import { combineRgb } from '@companion-module/base'
import { accelFactor, accelOption, clamp, enqueue, gainText, round, ticksOf, ticksOption } from './eq_dials.js'
import { first, getRole, triple } from './input_dials.js'

// U357N "Operate" page for the Stream Deck+: power, mute and the amp's main level (Config/Config_PotiLevel, the
// level R1 shows as "Level"). Power and mute reuse the module's existing actions and feedbacks; this file adds the
// level dial and the text variables for the button labels.

const LEVEL = 'Config/Config_PotiLevel'
export const OP_RED = combineRgb(0xc0, 0x20, 0x20)

export const operateVariables = [
	{ variableId: 'op_power_text', name: 'Operate: ON or STANDBY' },
	{ variableId: 'op_mute_text', name: 'Operate: MUTED or Unmuted' },
	{ variableId: 'op_level', name: 'Operate: amp level in dB' },
	{ variableId: 'op_level_text', name: 'Operate: amp level as R1 shows it, e.g. -3,5 dB' },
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

async function readLevel(self) {
	const obj = await getRole(self, LEVEL)
	const api = levelApi(obj)
	const [value, min, max] = triple(await obj[api.get]())
	return { obj, api, value, min, max }
}

export async function refreshLevel(self) {
	try {
		const l = await readLevel(self)
		self.setVariableValues({ op_level: round(l.value, 1), op_level_text: gainText(l.value) })
	} catch (e) {
		self.log('warn', 'Operate dials: could not read the level: ' + (e?.message ?? e))
	}
}

export function initOperateDials(self) {
	const device = self.remoteDevice
	enqueue(self, 'operate', async () => {
		await refreshLevel(self)
		try {
			const obj = await getRole(self, LEVEL)
			const api = levelApi(obj)
			self.log('debug', `Operate dials: level object uses ${api.get}/${api.set}`)
			for (const name of ['OnGainChanged', 'OnSettingChanged', 'OnReadingChanged']) {
				await obj[name]?.subscribe?.(() => {
					if (self.remoteDevice === device) enqueue(self, 'follow', () => refreshLevel(self))
				})
			}
		} catch (e) {
			self.log('warn', 'Operate dials: could not follow the level: ' + (e?.message ?? e))
		}
	})
}

export function operateDialActions(self) {
	return {
		op_level: {
			name: 'Operate: amp level (dial)',
			description: 'Step in dB (negative = down), with speed-up when turned fast. Range as the amp reports it.',
			options: [
				{ id: 'step', type: 'number', label: 'Step in dB (negative = down)', min: -30, max: 30, default: 0.5 },
				accelOption(8),
				ticksOption,
			],
			callback: async (event) => {
				if (!self.ready) return
				const step = Number(event.options.step)
				if (!Number.isFinite(step) || step === 0) return
				const k = accelFactor(self, 'op_level', Math.sign(step), event.options.accel) * ticksOf(event)
				await enqueue(self, 'level', async () => {
					const l = await readLevel(self)
					if (!l.api.set) return
					const target = round(clamp(l.value + step * k, l.min ?? -57.5, l.max ?? 6), 1)
					if (target !== round(l.value, 1)) await l.obj[l.api.set](target)
					await refreshLevel(self)
				})
			},
		},
	}
}
