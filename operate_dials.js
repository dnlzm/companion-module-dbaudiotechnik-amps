import { combineRgb } from '@companion-module/base'
import { accelFactor, accelOption, clamp, enqueue, gainText, round, ticksOf, ticksOption } from './eq_dials.js'
import { Types } from 'aes70'
import { chSuffix, first, getRole, triple } from './input_dials.js'

// U357N "Operate" page for the Stream Deck+: power, mute and the amp's main level (Config/Config_PotiLevel, the
// level R1 shows as "Level"). Power and mute reuse the module's existing actions and feedbacks; this file adds the
// level dial and the text variables for the button labels.

const levelPath = (self, ch) => 'Config/Config_PotiLevel' + chSuffix(self, ch)
const mutePath = (ch) => 'Config/Config_Mute' + (ch + 1)
// D90: level and mute are per channel (the channel the EQ dials use); the U357N has one of each for the whole amp
const isD90 = (self) => self.type === 'D90'
const selected = (self) => (isD90(self) ? (self.eqChannel ?? 0) : 0)
export const OP_RED = combineRgb(0xc0, 0x20, 0x20)

const channelOption = {
	id: 'channel',
	type: 'dropdown',
	label: 'Channel (D90)',
	choices: [
		{ id: 'sel', label: 'Selected channel (Ch A-D keys)' },
		{ id: '1', label: 'Channel A' },
		{ id: '2', label: 'Channel B' },
		{ id: '3', label: 'Channel C' },
		{ id: '4', label: 'Channel D' },
	],
	default: 'sel',
}
// Channel index (0-3) an action or feedback means; the U357N has only one
const channelOf = (self, option) => (!isD90(self) ? 0 : option && option !== 'sel' ? Number(option) - 1 : selected(self))
const LETTERS = ['A', 'B', 'C', 'D']

export function operateDialFeedbacks(self) {
	return {
		op_muted: {
			name: 'Operate: channel is muted (D90)',
			type: 'boolean',
			description: 'True while the chosen channel is muted. Red by default.',
			defaultStyle: { bgcolor: OP_RED, color: combineRgb(255, 255, 255) },
			options: [channelOption],
			callback: (feedback) => {
				const ch = channelOf(self, feedback.options.channel)
				return self.getVariableValue(`op_ch${ch + 1}_mute_on`) === 1
			},
		},
	}
}

export const operateVariables = [
	{ variableId: 'op_power_text', name: 'Operate: ON or STANDBY' },
	{ variableId: 'op_mute_text', name: 'Operate: MUTED or Unmuted' },
	{ variableId: 'op_mute_on', name: 'Operate: 1 when muted (D90: the selected channel)' },
	{ variableId: 'op_level', name: 'Operate: amp level in dB' },
	{ variableId: 'op_level_text', name: 'Operate: amp level as R1 shows it, e.g. -3,5 dB' },
	...[1, 2, 3, 4].flatMap((n) => [
		{ variableId: `op_ch${n}_level_text`, name: `Operate: level of channel ${LETTERS[n - 1]} (D90), e.g. -3,5 dB` },
		{ variableId: `op_ch${n}_mute_on`, name: `Operate: 1 when channel ${LETTERS[n - 1]} is muted (D90)` },
		{ variableId: `op_ch${n}_mute_text`, name: `Operate: MUTED or Unmuted for channel ${LETTERS[n - 1]} (D90)` },
	]),
]

// The level object type is not known in advance (the amp reports it as a plain object): use whichever getter and
// setter pair it offers.
const PAIRS = [
	['GetGain', 'SetGain'],
	['GetSetting', 'SetSetting'],
	['GetReading', null],
]
function levelApi(obj) {
	for (const [get, set] of PAIRS) if (typeof obj[get] === 'function' && (!set || typeof obj[set] === 'function')) return { get, set }
	throw new Error('level object has no known getter')
}

async function readLevel(self, ch = selected(self)) {
	const obj = await getRole(self, levelPath(self, ch))
	const api = levelApi(obj)
	const [value, min, max] = triple(await obj[api.get]())
	return { obj, api, value, min, max }
}

// Level of one channel (the selected one by default); the selected channel also feeds op_level / op_level_text
export async function refreshLevel(self, ch = selected(self)) {
	try {
		const l = await readLevel(self, ch)
		const vars = { [`op_ch${ch + 1}_level_text`]: gainText(l.value) }
		if (ch === selected(self)) Object.assign(vars, { op_level: round(l.value, 1), op_level_text: gainText(l.value) })
		self.setVariableValues(vars)
	} catch (e) {
		self.log('warn', 'Operate dials: could not read the level: ' + (e?.message ?? e))
	}
}

// Mute state of one channel (D90). OcaMuteState: Muted = 1, Unmuted = 2.
async function refreshMute(self, ch = selected(self)) {
	if (!isD90(self)) return
	try {
		const state = await (await getRole(self, mutePath(ch))).GetState()
		const muted = Number(state?.value ?? state) === Types.OcaMuteState.Muted.value
		const vars = { [`op_ch${ch + 1}_mute_on`]: muted ? 1 : 0, [`op_ch${ch + 1}_mute_text`]: muted ? 'MUTED' : 'Unmuted' }
		if (ch === selected(self)) Object.assign(vars, { op_mute_on: muted ? 1 : 0, op_mute_text: muted ? 'MUTED' : 'Unmuted' })
		self.setVariableValues(vars)
		self.checkFeedbacks('op_muted')
	} catch (e) {
		self.log('warn', 'Operate dials: could not read the mute state: ' + (e?.message ?? e))
	}
}

const channelCount = (self) => (isD90(self) ? 4 : 1)

export function initOperateDials(self) {
	const device = self.remoteDevice
	// A channel change on the D90 moves the selected-channel variables
	self.channelListeners?.push(() =>
		enqueue(self, 'channel level', async () => {
			await refreshLevel(self)
			await refreshMute(self)
		}),
	)
	enqueue(self, 'operate', async () => {
		for (let ch = 0; ch < channelCount(self); ch++) {
			await refreshLevel(self, ch)
			await refreshMute(self, ch)
		}
		for (let ch = 0; ch < channelCount(self); ch++) {
			try {
				const obj = await getRole(self, levelPath(self, ch))
				for (const name of ['OnGainChanged', 'OnSettingChanged', 'OnReadingChanged']) {
					await obj[name]?.subscribe?.(() => {
						if (self.remoteDevice === device) enqueue(self, 'follow', () => refreshLevel(self, ch))
					})
				}
				if (isD90(self)) {
					await (await getRole(self, mutePath(ch))).OnStateChanged?.subscribe?.(() => {
						if (self.remoteDevice === device) enqueue(self, 'follow', () => refreshMute(self, ch))
					})
				}
			} catch (e) {
				self.log('warn', 'Operate dials: could not follow the level or mute: ' + (e?.message ?? e))
			}
		}
	})
}

export function operateDialActions(self) {
	return {
		...(isD90(self)
			? {
					op_mute: {
						name: 'Operate: mute a channel (D90)',
						description: 'Mutes, unmutes or toggles a channel (default: the one the Ch A-D keys selected). Changes the sound of a live system.',
						options: [
							{
								id: 'mode',
								type: 'dropdown',
								label: 'Mode',
								choices: [
									{ id: 'toggle', label: 'Toggle' },
									{ id: 'mute', label: 'Mute' },
									{ id: 'unmute', label: 'Unmute' },
								],
								default: 'toggle',
							},
							channelOption,
						],
						callback: async (event) => {
							if (!self.ready) return
							const ch = channelOf(self, event.options.channel)
							await enqueue(self, 'mute', async () => {
								const obj = await getRole(self, mutePath(ch))
								const state = await obj.GetState()
								const muted = Number(state?.value ?? state) === Types.OcaMuteState.Muted.value
								const target = event.options.mode === 'toggle' ? !muted : event.options.mode === 'mute'
								if (target !== muted) await obj.SetState(target ? Types.OcaMuteState.Muted : Types.OcaMuteState.Unmuted)
								await refreshMute(self, ch)
							})
						},
					},
				}
			: {}),
		op_level: {
			name: 'Operate: level (dial)',
			description: 'Step in dB (negative = down), with speed-up when turned fast. Range as the amp reports it. D90: pick a channel or use the selected one.',
			options: [
				{ id: 'step', type: 'number', label: 'Step in dB (negative = down)', min: -30, max: 30, default: 0.5 },
				accelOption(8),
				ticksOption,
				channelOption,
			],
			callback: async (event) => {
				if (!self.ready) return
				const step = Number(event.options.step)
				if (!Number.isFinite(step) || step === 0) return
				const ch = channelOf(self, event.options.channel)
				const k = accelFactor(self, 'op_level' + ch, Math.sign(step), event.options.accel) * ticksOf(event)
				await enqueue(self, 'level', async () => {
					const l = await readLevel(self, ch)
					if (!l.api.set) return
					const target = round(clamp(l.value + step * k, l.min ?? -57.5, l.max ?? 6), 1)
					if (target !== round(l.value, 1)) await l.obj[l.api.set](target)
					await refreshLevel(self, ch)
				})
			},
		},
	}
}
