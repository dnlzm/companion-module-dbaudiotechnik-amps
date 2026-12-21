import { combineRgb } from '@companion-module/base'
import { R1_BLUE } from './eq_dials.js'
import { accelFactor, accelOption, clamp, enqueue, gainText, num, round, ticksOf, ticksOption } from './eq_dials.js'

// U357N input page for the Stream Deck+: M1-M4 (Milan inputs) and A1 (analog input) with on/off and input gain,
// plus the amp delay (ms, on/off) and CPL (-9..+5 dB). Objects found by reading the amp's role map:
//   gain   Input_Milan/Input_Milan_Gain1..4, Input_Analog/Input_Analog_Gain   (GetGain/SetGain, -57.5..+6 dB)
//   on/off Config/Config_InputEnable9..12 = M1..M4, Config_InputEnable1 = A1   (position 0/1, R1 routing switch)
//   delay  Config/Config_Delay (GetSetting/SetSetting, ms) and Config_DelayOn  (position 0/1)
//   CPL    Config/Config_Filter3 (GetSetting/SetSetting, -9..+5)
//   source Input_Milan/Input_Milan_TalkerStream1..4 (text such as "0x480B... via Stream 1 (Ch 1)")

// D90 (verified on a live amp): four channels, each with its own routing switch, delay, CPL and level, selected with
// self.eqChannel (0-3, the same channel as the EQ dials). The routing matrix has 18 inputs per channel: A1-A4 = 1-4,
// AES = 5-8, Milan M1-M8 = 9-16. The role names of the switches are irregular (input 1 is 19, 110, 111, 112),
// so enableName() spells them out. Gains are per input (not per channel): Input_Milan_Gain1..8, Input_Analog_Gain1..4.
// R1 "Input routing" shows M1-M8, D1-D4 (AES) and A1-A4; the D90 offers all 16, the U357N only M1-M4 and A1.
const ALL_INPUTS = [
	...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ id: `m${n}`, label: `M${n}`, kind: 'milan', n })),
	...[1, 2, 3, 4].map((n) => ({ id: `d${n}`, label: `D${n}`, kind: 'digital', n })),
	...[1, 2, 3, 4].map((n) => ({ id: `a${n}`, label: `A${n}`, kind: 'analog', n })),
]
const U357N_INPUTS = ['m1', 'm2', 'm3', 'm4', 'a1']
const inputsOf = (self) => (self.type === 'D90' ? ALL_INPUTS : ALL_INPUTS.filter((c) => U357N_INPUTS.includes(c.id)))
const channelOf = (id) => ALL_INPUTS.find((c) => c.id === id)
const isD90 = (self) => self.type === 'D90'
// Channel the dials act on (0-3); the U357N has one set of values for the whole amp
export const channelIndex = (self) => (isD90(self) ? (self.eqChannel ?? 0) : 0)
// Suffix of per-channel role names: Config_Delay1..4 on the D90, Config_Delay on the U357N
export const chSuffix = (self, ch = channelIndex(self)) => (isD90(self) ? String(ch + 1) : '')

function enableName(input, ch) {
	const c = ch + 1
	if (input === 1) return ['19', '110', '111', '112'][ch]
	if (input === 11) return ['113', '114', '115', '116'][ch]
	return `${input}${c}`
}
function pathsOf(self, c, ch = channelIndex(self)) {
	if (!isD90(self)) {
		return c.kind === 'milan'
			? {
					gain: `Input_Milan/Input_Milan_Gain${c.n}`,
					enable: `Config/Config_InputEnable${8 + c.n}`,
					source: `Input_Milan/Input_Milan_TalkerStream${c.n}`,
				}
			: { gain: 'Input_Analog/Input_Analog_Gain', enable: `Config/Config_InputEnable${c.n}` }
	}
	if (c.kind === 'milan') {
		return {
			gain: `Input_Milan/Input_Milan_Gain${c.n}`,
			enable: `Config/Config_InputEnable${enableName(8 + c.n, ch)}`,
			source: `Input_Milan/Input_Milan_TalkerStream${c.n}`,
		}
	}
	if (c.kind === 'digital') {
		return { gain: `Input_Digital/Input_Digital_Gain${c.n}`, enable: `Config/Config_InputEnable${enableName(4 + c.n, ch)}` }
	}
	return { gain: `Input_Analog/Input_Analog_Gain${c.n}`, enable: `Config/Config_InputEnable${enableName(c.n, ch)}` }
}
const delayPath = (self, ch) => 'Config/Config_Delay' + chSuffix(self, ch)
const delayOnPath = (self, ch) => 'Config/Config_DelayOn' + chSuffix(self, ch)
const cplPath = (self, ch) => 'Config/Config_Filter3' + chSuffix(self, ch)

const channelChoices = (self) => inputsOf(self).map((c) => ({ id: c.id, label: c.label }))

export const inputDialVariables = (self) => [
	...inputsOf(self).flatMap((c) => [
		{ variableId: `in_${c.id}_gain`, name: `Input ${c.label}: gain in dB` },
		{ variableId: `in_${c.id}_gain_text`, name: `Input ${c.label}: gain as R1 shows it, e.g. -33,5 dB` },
		{ variableId: `in_${c.id}_on`, name: `Input ${c.label}: 1 when the input is on in the routing` },
		...(c.kind === 'milan' ? [{ variableId: `in_${c.id}_source`, name: `Input ${c.label}: subscribed stream and channel` }] : []),
		...(c.kind === 'milan' ? [{ variableId: `in_${c.id}_talker`, name: `Input ${c.label}: first 4 characters of the talker ID (after 0x)` }] : []),
	]),
	{ variableId: 'in_delay_ms', name: 'Delay in ms' },
	{ variableId: 'in_delay_text', name: 'Delay as text, e.g. 1,1 ms' },
	{ variableId: 'in_delay_on', name: 'Delay: 1 when switched on' },
	{ variableId: 'in_cpl', name: 'CPL in dB' },
	{ variableId: 'in_cpl_text', name: 'CPL as text, e.g. -3,0 dB' },
]

// The role map is cached per connection (a reconnect creates a new remoteDevice)
export async function getRole(self, path) {
	if (self.inputRoleMap?.device !== self.remoteDevice) {
		self.inputRoleMap = { device: self.remoteDevice, map: self.remoteDevice.get_role_map() }
	}
	const obj = (await self.inputRoleMap.map).get(path)
	if (!obj) throw new Error('object ' + path + ' not found')
	return obj
}

// Getters return [value, min, max]; text getters return the string
export const first = (r) => (typeof r === 'string' ? r : (r?.values ?? r?.value ?? r)?.[0] ?? r)
export const triple = (r) => r?.values ?? r

const delayText = (ms) => `${ms < 100 ? num(round(ms, 1), 1) : num(Math.round(ms), 0)} ms`

async function readChannel(self, c, vars) {
	try {
		const p = pathsOf(self, c)
		const [gain] = triple(await (await getRole(self, p.gain)).GetGain())
		vars[`in_${c.id}_gain`] = round(gain, 1)
		vars[`in_${c.id}_gain_text`] = gainText(gain)
		vars[`in_${c.id}_on`] = Number(first(await (await getRole(self, p.enable)).GetPosition())) === 1 ? 1 : 0
		if (p.source) {
			const src = String(first(await (await getRole(self, p.source)).GetString())).replace(/\s+/g, ' ')
			vars[`in_${c.id}_source`] = src
			vars[`in_${c.id}_talker`] = /0x([0-9a-f]{4})/i.exec(src)?.[1]?.toUpperCase() ?? ''
		}
	} catch (e) {
		self.log('warn', `Input dials: could not read ${c.label}: ${e?.message ?? e}`)
	}
}

async function readDelayCpl(self, vars) {
	try {
		const [ms] = triple(await (await getRole(self, delayPath(self))).GetSetting())
		vars.in_delay_ms = round(ms, 2)
		vars.in_delay_text = delayText(ms)
		vars.in_delay_on = Number(first(await (await getRole(self, delayOnPath(self))).GetPosition())) === 1 ? 1 : 0
		const [cpl] = triple(await (await getRole(self, cplPath(self))).GetSetting())
		vars.in_cpl = round(cpl, 1)
		vars.in_cpl_text = gainText(cpl)
	} catch (e) {
		self.log('warn', `Input dials: could not read delay/CPL: ${e?.message ?? e}`)
	}
}

async function refreshAll(self) {
	const vars = {}
	for (const c of inputsOf(self)) await readChannel(self, c, vars)
	await readDelayCpl(self, vars)
	self.setVariableValues(vars)
	self.checkFeedbacks('in_on')
}

async function refreshChannel(self, c) {
	const vars = {}
	await readChannel(self, c, vars)
	self.setVariableValues(vars)
	self.checkFeedbacks('in_on')
}

async function refreshDelayCpl(self) {
	const vars = {}
	await readDelayCpl(self, vars)
	self.setVariableValues(vars)
	self.checkFeedbacks('in_on')
}

// Read everything on connect and follow changes made in R1 or elsewhere through the amp's own notifications
export function initInputDials(self) {
	self.inputRefreshQueue = Promise.resolve()
	const device = self.remoteDevice
	// A channel change on the D90 shows that channel's inputs, delay and CPL
	self.channelListeners?.push(() => enqueue(self, 'channel inputs', () => refreshAll(self)))
	const watch = async (path, events, onChange) => {
		try {
			const obj = await getRole(self, path)
			for (const name of events) {
				await obj[name]?.subscribe?.(() => {
					if (self.remoteDevice === device) onChange()
				})
			}
		} catch (e) {
			self.log('warn', `Input dials: could not follow ${path}: ${e?.message ?? e}`)
		}
	}
	;(async () => {
		await enqueue(self, 'inputs', () => refreshAll(self))
		// Every channel is watched; a change refreshes what the dials currently show
		const channelCount = isD90(self) ? 4 : 1
		for (let ch = 0; ch < channelCount; ch++) {
			for (const c of inputsOf(self)) {
				const change = () => enqueue(self, 'follow', () => refreshChannel(self, c))
				const p = pathsOf(self, c, ch)
				await watch(p.gain, ['OnGainChanged'], change)
				await watch(p.enable, ['OnPositionChanged'], change)
				if (p.source) await watch(p.source, ['OnStringChanged'], change)
			}
			const change = () => enqueue(self, 'follow', () => refreshDelayCpl(self))
			await watch(delayPath(self, ch), ['OnSettingChanged'], change)
			await watch(delayOnPath(self, ch), ['OnPositionChanged'], change)
			await watch(cplPath(self, ch), ['OnSettingChanged'], change)
		}
	})().catch((e) => self.log('warn', 'Input dials: ' + (e?.message ?? e)))
}

// Delay step: 0.1 ms below 10 ms, 1 ms below 100 ms, 10 ms below 1 s, then 100 ms (the next range starts exactly on its edge)
function delayStep(ms, direction) {
	const at = direction > 0 ? ms : ms - 1e-6
	return at < 10 ? 0.1 : at < 100 ? 1 : at < 1000 ? 10 : 100
}

export function inputDialActions(self) {
	return {
		in_toggle: {
			name: 'Input: switch an input on or off (routing)',
			description: 'M1-M4 and A1: the same switch as the blue M1..M4 buttons in R1 (Input routing).',
			options: [
				{ id: 'channel', type: 'dropdown', label: 'Input', choices: channelChoices(self), default: 'm1' },
				{
					id: 'mode',
					type: 'dropdown',
					label: 'Mode',
					choices: [
						{ id: 'toggle', label: 'Toggle' },
						{ id: 'on', label: 'On' },
						{ id: 'off', label: 'Off' },
					],
					default: 'toggle',
				},
			],
			callback: async (event) => {
				if (!self.ready) return
				const c = channelOf(event.options.channel)
				await enqueue(self, 'toggle', async () => {
					const obj = await getRole(self, pathsOf(self, c).enable)
					const now = Number(first(await obj.GetPosition())) === 1
					const target = event.options.mode === 'toggle' ? !now : event.options.mode === 'on'
					if (target !== now) await obj.SetPosition(target ? 1 : 0)
					await refreshChannel(self, c)
				})
			},
		},
		in_gain: {
			name: 'Input: gain of an input (dial)',
			description: 'Step in dB (negative = down), range -57.5..+6 dB, with speed-up when turned fast.',
			options: [
				{ id: 'channel', type: 'dropdown', label: 'Input', choices: channelChoices(self), default: 'm1' },
				{ id: 'step', type: 'number', label: 'Step in dB (negative = down)', min: -30, max: 30, default: 0.5 },
				accelOption(8),
				ticksOption,
			],
			callback: async (event) => {
				if (!self.ready) return
				const step = Number(event.options.step)
				if (!Number.isFinite(step) || step === 0) return
				const c = channelOf(event.options.channel)
				const k = accelFactor(self, 'in_' + c.id, Math.sign(step), event.options.accel) * ticksOf(event)
				await enqueue(self, 'gain', async () => {
					const obj = await getRole(self, pathsOf(self, c).gain)
					const [gain, min, max] = triple(await obj.GetGain())
					const target = round(clamp(gain + step * k, min ?? -57.5, max ?? 6), 1)
					if (target !== round(gain, 1)) await obj.SetGain(target)
					await refreshChannel(self, c)
				})
			},
		},
		in_delay: {
			name: 'Delay: change the delay time (dial)',
			description: 'Step size follows the value: 0.1 ms below 10 ms, 1 ms below 100 ms, 10 ms below 1 s, then 100 ms. Range 0.3..10000 ms.',
			options: [{ id: 'step', type: 'number', label: 'Direction (negative = shorter)', min: -10, max: 10, default: 1 }, accelOption(5), ticksOption],
			callback: async (event) => {
				if (!self.ready) return
				const direction = Math.sign(Number(event.options.step))
				if (!direction) return
				const ticks = accelFactor(self, 'in_delay', direction, event.options.accel) * ticksOf(event)
				await enqueue(self, 'delay', async () => {
					const obj = await getRole(self, delayPath(self))
					const [ms, min, max] = triple(await obj.GetSetting())
					let v = ms
					for (let i = 0; i < Math.max(1, Math.round(ticks)); i++) v = round(clamp(v + direction * delayStep(v, direction), min ?? 0.3, max ?? 10000), 2)
					if (v !== round(ms, 2)) await obj.SetSetting(v)
					await refreshDelayCpl(self)
				})
			},
		},
		in_delay_toggle: {
			name: 'Delay: switch on or off',
			options: [
				{
					id: 'mode',
					type: 'dropdown',
					label: 'Mode',
					choices: [
						{ id: 'toggle', label: 'Toggle' },
						{ id: 'on', label: 'On' },
						{ id: 'off', label: 'Off' },
					],
					default: 'toggle',
				},
			],
			callback: async (event) => {
				if (!self.ready) return
				await enqueue(self, 'delay on', async () => {
					const obj = await getRole(self, delayOnPath(self))
					const now = Number(first(await obj.GetPosition())) === 1
					const target = event.options.mode === 'toggle' ? !now : event.options.mode === 'on'
					if (target !== now) await obj.SetPosition(target ? 1 : 0)
					await refreshDelayCpl(self)
				})
			},
		},
		in_cpl: {
			name: 'CPL: change the value (dial)',
			description: 'Step in dB (negative = down), range -9..+5 dB.',
			options: [{ id: 'step', type: 'number', label: 'Step in dB (negative = down)', min: -14, max: 14, default: 1 }, ticksOption],
			callback: async (event) => {
				if (!self.ready) return
				const step = Number(event.options.step)
				if (!Number.isFinite(step) || step === 0) return
				const k = ticksOf(event)
				await enqueue(self, 'cpl', async () => {
					const obj = await getRole(self, cplPath(self))
					const [cpl, min, max] = triple(await obj.GetSetting())
					const target = round(clamp(cpl + step * k, min ?? -9, max ?? 5), 1)
					if (target !== round(cpl, 1)) await obj.SetSetting(target)
					await refreshDelayCpl(self)
				})
			},
		},
	}
}

export function inputDialFeedbacks(self) {
	return {
		in_on: {
			name: 'Input dials: input, delay or CPL is switched on',
			type: 'boolean',
			description: 'True when the input is on in the routing, or the delay is on. Blue (R1 style) by default.',
			defaultStyle: { bgcolor: R1_BLUE, color: combineRgb(255, 255, 255) },
			options: [
				{
					id: 'item',
					type: 'dropdown',
					label: 'What',
					choices: [...channelChoices(self), { id: 'delay', label: 'Delay' }],
					default: 'm1',
				},
			],
			callback: (feedback) => self.getVariableValue(`in_${feedback.options.item}_on`) === 1,
		},
	}
}
