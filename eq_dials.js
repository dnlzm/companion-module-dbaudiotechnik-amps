import { combineRgb } from '@companion-module/base'
import { OcaFilterDB } from './amp_custom_class/eq/OcaFilterDB.js'

// Four Stream Deck+ dials for the EQ: band selection, frequency, Q and gain (U357N and D90).
// Both amps have two EQs of 16 bands (band number 1-32 = EQ1 bands 1-16, then EQ2 bands 1-16).
// Dial 1 picks the band; the other dials act on the selected band (of the selected channel on the D90).
// Object layout per model (Eq_Fg roles, ONo = 0x1RR087ff + channel bits at 15+, RR = record):
//  - U357N: 32 objects Eq/Eq_Fg1..32, shared by both channels (one set of bands for the whole amp).
//  - D90: 128 objects Eq/Eq_Fg1..128 = 32 records x 4 channels, Eq_Fg<(band - 1) * 4 + channel> (channel 1-4 = A-D).

const BAND_COUNT = 32
const BANDS_PER_EQ = 16
const SHAPE_NONE = 0
const SHAPE_NOTCH = 2
const SHAPE_ASYMMETRIC = 5
const SHAPE_LOW_SHELF = 3
const SHAPE_HIGH_SHELF = 4
// Shelving filters have a slope instead of a Q: OcaDBEQSlope 1..4 = 6, 12, 18, 24 dB/octave
const SLOPE_DB = [6, 12, 18, 24]
const isShelf = (shape) => shape === SHAPE_LOW_SHELF || shape === SHAPE_HIGH_SHELF
// Names as R1 shows them
const SHAPE_NAMES = ['Off', 'PEQ', 'Notch', 'LoShelv', 'HiShelv', 'Asym.']
// R1 colours (taken from its help screenshots): grey panel, blue for what is switched on
export const R1_BLUE = combineRgb(0x1b, 0x78, 0xa3)
// d&b green of the group headers and fader fills in R1 (#8cb45a is the lighter fader fill)
export const R1_GREEN = combineRgb(0x73, 0x96, 0x46)
export const R1_GREY = combineRgb(0x53, 0x53, 0x53)
export const R1_TEXT = combineRgb(0xdf, 0xe1, 0xe3)
// R1 follows the OS locale; on a German system it shows 0,70 and 1,92 oct
const DECIMAL = ','
// Shapes the knob walks through while it is held, left to right: PEQ (default), Notch, low shelf, high shelf
const SHAPE_CYCLE = [1, 2, 3, 4]
const DEFAULTS = { freq: 1000, q: 0.7, gain: 0 }

const EQ_MODELS = {
	U357N: { channels: 1, role: (_ch, n) => 'Eq/Eq_Fg' + n },
	D90: { channels: 4, role: (ch, n) => 'Eq/Eq_Fg' + ((n - 1) * 4 + ch + 1) },
}
const CHANNEL_LETTERS = ['A', 'B', 'C', 'D']
export const hasEqDials = (type) => type in EQ_MODELS
const eqModel = (self) => EQ_MODELS[self.type] ?? EQ_MODELS.U357N
// Role name of band n (1-32) on channel ch (0-3; the selected one by default)
const roleOf = (self, n, ch = self.eqChannel ?? 0) => eqModel(self).role(ch, n)

export const eqDialVariables = [
	{ variableId: 'eq_sel_band', name: 'EQ dials: selected band number (1-32)' },
	{ variableId: 'eq_sel_label', name: 'EQ dials: selected band, e.g. EQ2.3' },
	{ variableId: 'eq_sel_channel', name: 'EQ dials: selected channel number (1-4, D90 only)' },
	{ variableId: 'eq_sel_channel_text', name: 'EQ dials: selected channel, e.g. Channel B (D90 only)' },
{ variableId: 'eq_sel_shape', name: 'EQ dials: shape of the selected band' },
	{ variableId: 'eq_sel_freq', name: 'EQ dials: frequency (Hz) of the selected band' },
	{ variableId: 'eq_sel_freq_text', name: 'EQ dials: frequency text as R1 shows it, e.g. 1000 Hz' },
	{ variableId: 'eq_sel_q', name: 'EQ dials: Q of the selected band' },
	{ variableId: 'eq_sel_gain', name: 'EQ dials: gain (dB) of the selected band' },
	{ variableId: 'eq_sel_gain_text', name: 'EQ dials: gain text, e.g. 2,5 dB' },
	{ variableId: 'eq_sel_q_title', name: 'EQ dials: title of the third field, Q or Slope (shelving filters)' },
	{ variableId: 'eq_sel_q_text', name: 'EQ dials: Q as R1 shows it, e.g. 0,70, or the slope of a shelf, e.g. 12 dB/oct' },
	{ variableId: 'eq_sel_bw_text', name: 'EQ dials: bandwidth in octaves, e.g. 1,92 oct' },
	{ variableId: 'eq_sel_eqs_text', name: 'EQ dials: which EQ the band is in, e.g. [EQ1]  EQ2' },
	{ variableId: 'eq_sel_bandno_text', name: 'EQ dials: band within its EQ, e.g. Band 7' },
	{ variableId: 'eq_sel_bypass', name: 'EQ dials: bypass flag of the selected band as the amp reports it (1 = band is on, as the On button in R1)' },
	{ variableId: 'eq_sel_active', name: 'EQ dials: 1 if the selected band changes the sound, else 0' },
]

export function bandLabel(n) {
	return `EQ${n <= BANDS_PER_EQ ? 1 : 2}.${((n - 1) % BANDS_PER_EQ) + 1}`
}

export const num = (v, decimals) => v.toFixed(decimals).replace('.', DECIMAL)

// R1 shows frequencies in plain Hz ("1000 Hz")
function freqText(hz) {
	return `${hz >= 100 ? Math.round(hz) : num(Math.round(hz * 10) / 10, 1)} Hz`
}

export function gainText(db) {
	return `${num(Math.round(db * 10) / 10, 1)} dB`
}

// Bandwidth in octaves of a peaking filter with this Q (Q 0.7 -> 1.92 oct, as in R1)
function bandwidthText(q) {
	return `${num((2 * Math.asinh(1 / (2 * q))) / Math.LN2, 2)} oct`
}

// R1's On button is the band's flag (1 = on, blue; 0 = off). The tile is blue while the band is on and not shape Off.
function isActive(b, bypassed) {
	return !bypassed && b.shape !== SHAPE_NONE
}

export function round(value, decimals) {
	const f = Math.pow(10, decimals)
	return Math.round(value * f) / f
}

// Band object by number. The role map is cached per connection (a reconnect creates a new remoteDevice).
async function getBand(self, n, ch = self.eqChannel ?? 0) {
	if (self.dialRoleMap?.device !== self.remoteDevice) {
		self.dialRoleMap = { device: self.remoteDevice, map: self.remoteDevice.get_role_map() }
	}
	const eq = (await self.dialRoleMap.map).get(roleOf(self, n, ch))
	if (!(eq instanceof OcaFilterDB)) throw new Error('EQ band ' + n + ' not found')
	return eq
}

// Getters return [value, min, max]
const triple = (reading) => reading.values ?? reading

async function readBand(eq) {
	const shape = await eq.GetShape()
	const [freq, fMin, fMax] = triple(await eq.GetPreFrequency())
	const [q, qMin, qMax] = triple(await eq.GetWidthParameter())
	const [gain, gMin, gMax] = triple(await eq.GetInbandGain())
	const slope = await eq.GetPreSlope()
	return {
		shape: Number(shape?.value ?? shape),
		freq,
		fMin,
		fMax,
		q,
		qMin,
		qMax,
		gain,
		gMin,
		gMax,
		slope: Number(slope?.value ?? slope),
	}
}

// Shows the selected band on variables (and so on the dial displays)
async function refreshSelected(self) {
	const n = self.eqSelected
	const vars = {
		eq_sel_band: n,
		eq_sel_label: bandLabel(n),
		eq_sel_eqs_text: n <= BANDS_PER_EQ ? '[EQ1]  EQ2' : 'EQ1  [EQ2]',
		eq_sel_bandno_text: `Band ${((n - 1) % BANDS_PER_EQ) + 1}`,
		eq_sel_channel: (self.eqChannel ?? 0) + 1,
		eq_sel_channel_text: eqModel(self).channels > 1 ? `Channel ${CHANNEL_LETTERS[self.eqChannel ?? 0]}` : '',
	}
	const key = roleOf(self, n)
	try {
		const eq = await getBand(self, n)
		const b = await readBand(eq)
		// The bypass flag can be read back (method 4/19), so what R1 or another controller did is picked up here too
		try {
			const raw = await eq.GetBypass()
			const flag = Number(raw?.value ?? raw)
			if (flag === 0) self.eqBypassed.add(key)
			else self.eqBypassed.delete(key)
			vars.eq_sel_bypass = flag
		} catch {
			// older firmware: keep the remembered state
		}
		Object.assign(vars, {
			eq_sel_shape: SHAPE_NAMES[b.shape] ?? String(b.shape),
			eq_sel_freq: round(b.freq, 2),
			eq_sel_freq_text: freqText(b.freq),
			eq_sel_q: round(b.q, 2),
			eq_sel_q_title: isShelf(b.shape) ? 'Slope' : 'Q',
			eq_sel_q_text: isShelf(b.shape) ? `${SLOPE_DB[b.slope - 1] ?? '?'} dB/oct` : num(b.q, 2),
			eq_sel_bw_text: bandwidthText(b.q),
			eq_sel_active: isActive(b, self.eqBypassed?.has(key)) ? 1 : 0,
			eq_sel_gain: round(b.gain, 1),
			eq_sel_gain_text: gainText(b.gain),
		})
	} catch (e) {
		self.log('warn', 'EQ dials: could not read ' + bandLabel(n) + ': ' + (e?.message ?? e))
	}
	self.setVariableValues(vars)
	self.checkFeedbacks('eq_sel_active', 'eq_channel_is')
}

// All dial actions run one after another: a fast turn sends many clicks and each must read what the last one wrote
export function enqueue(self, name, job) {
	const previous = self.eqDialQueue ?? Promise.resolve()
	const next = previous
		.then(job)
		.catch((e) => self.log('warn', `EQ dials (${name}) failed: ` + (e?.message ?? e)))
	self.eqDialQueue = next
	return next
}

// Knob 1 does two jobs: turned = band selection, pushed and turned = shape. Companion has no "turn while pushed"
// action set, so the knob's press/release set a flag (eq_knob_hold) and the turn actions check it.
// A fast turn can reach Companion as ONE rotate event carrying several ticks (the Stream Deck+ reports the encoder
// in batches), and Companion runs the rotate actions once per event whatever the count. The count is available as
// the variable $(this:delta), so the presets pass it in here and every tick is applied.
export const ticksOption = {
	id: 'ticks',
	type: 'textinput',
	label: 'Ticks per event (use $(this:delta) on a knob)',
	useVariables: true,
	default: '1',
}
export function ticksOf(event) {
	const n = Math.abs(Math.round(Number(event.options.ticks)))
	return Number.isFinite(n) && n >= 1 ? Math.min(n, 64) : 1
}

const whenOption = {
	id: 'when',
	type: 'dropdown',
	label: 'Run when the knob is',
	choices: [
		{ id: 'any', label: 'Always' },
		{ id: 'free', label: 'Not pushed' },
		{ id: 'held', label: 'Pushed (turn while pushed)' },
	],
	default: 'any',
}
function runsNow(self, when) {
	const held = !!self.eqKnobHeld[1]
	if (when === 'held') {
		if (held) self.eqKnobTurned[1] = true
		return held
	}
	return when !== 'free' || !held
}

// Fast mode: while the named knob is pushed, a turn counts as `factor` ticks. Turning marks the push as used.
function fastOf(self, event) {
	const knob = Number(event.options.fastKnob)
	if (!(knob > 0) || !self.eqKnobHeld[knob]) return 1
	self.eqKnobTurned[knob] = true
	const factor = Number(event.options.fastFactor)
	return factor > 1 ? factor : 1
}
const fastOptions = (knob, factor) => [
	{ id: 'fastKnob', type: 'number', label: 'Fast mode while this knob (1-4) is pushed, 0 = off', min: 0, max: 4, default: knob },
	{ id: 'fastFactor', type: 'number', label: 'Fast mode: multiplier', min: 1, max: 100, default: factor },
]

// Turning a knob fast sends clicks in quick succession; Companion does not tell us the speed, so it is measured as
// the time between two clicks of the same knob. Slower than SLOW_MS: factor 1. Faster: up to maxFactor (squared ramp).
const SLOW_MS = 250
export function accelFactor(self, key, direction, maxFactor) {
	self.eqLastClick ??= {}
	const now = Date.now()
	const last = self.eqLastClick[key]
	self.eqLastClick[key] = { at: now, direction }
	const max = Number(maxFactor)
	if (!last || last.direction !== direction || !(max > 1)) return 1
	const speed = clamp((SLOW_MS - (now - last.at)) / SLOW_MS, 0, 1)
	return 1 + (max - 1) * speed * speed
}
export const accelOption = (def) => ({
	id: 'accel',
	type: 'number',
	label: 'Speed-up when turned fast (largest multiplier, 1 = off)',
	min: 1,
	max: 200,
	default: def,
})

// Frequency steps like R1 below 1 kHz and logarithmic above: 1 Hz per tick up to 1 kHz, then 1/perOctave octave per
// tick (1/120: 1000 Hz, 1005.79, 1011.6 ...). Above 1 kHz the values sit on the grid 1000 * 2^(n/perOctave), so up and
// down always meet again and off-grid values snap onto the grid with the first tick.
function stepHz(freq, direction, count, perOctave) {
	let f = Math.round(freq * 100) / 100
	for (let i = 0; i < count; i++) {
		if (direction > 0 ? f < 1000 : f <= 1000) {
			f = direction > 0 ? Math.floor(f + 1e-9) + 1 : Math.ceil(f - 1e-9) - 1
		} else {
			const n = Math.log2(f / 1000) * perOctave
			const next = direction > 0 ? Math.floor(n + 5e-3) + 1 : Math.ceil(n - 5e-3) - 1
			f = Math.round(1000 * Math.pow(2, next / perOctave) * 100) / 100
		}
	}
	return f
}

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

// Writes the frequency like R1 does: primary and secondary together. The secondary frequency is the second corner
// of an Asymmetric filter, so that one is left alone.
async function writeFrequency(eq, shape, hz) {
	await eq.SetPreFrequency(hz)
	if (shape !== SHAPE_ASYMMETRIC) await eq.SetSecFrequency(hz)
}

export function eqDialActions(self) {
	return {
		eq_sel_band: {
			name: 'EQ dial: select band (EQ1.1-16, then EQ2.1-16, wraps)',
			description: 'Dial 1. Turns the selection by N bands (negative = down) or jumps to a given band.',
			options: [
				{
					id: 'mode',
					type: 'dropdown',
					label: 'Mode',
					choices: [
						{ id: 'step', label: 'Step by N bands' },
						{ id: 'set', label: 'Go to band number' },
					],
					default: 'step',
				},
				{ id: 'value', type: 'number', label: 'N (step) or band 1-32 (go to)', min: -32, max: 32, default: 1 },
				whenOption,
				ticksOption,
			],
			callback: async (event) => {
				if (!self.ready) return
				if (!runsNow(self, event.options.when)) return
				const value = Number(event.options.value) * (event.options.mode === 'set' ? 1 : ticksOf(event))
				if (!Number.isFinite(value)) return
				// Not queued behind amp writes: the selection itself is only local state
				const current = self.eqSelected ?? 1
				if (event.options.mode === 'set') {
					self.eqSelected = clamp(Math.round(value), 1, BANDS_PER_EQ * 2)
				} else {
					self.eqSelected = ((((current - 1 + Math.round(value)) % BAND_COUNT) + BAND_COUNT) % BAND_COUNT) + 1
				}
				await enqueue(self, 'select', () => refreshSelected(self))
			},
		},
		eq_sel_channel: {
			name: 'EQ dial: select channel (A-D, wraps; D90)',
			description: 'Chooses which channel the EQ dials act on. The band selection stays. Amps with one EQ for the whole amp ignore it.',
			options: [
				{
					id: 'mode',
					type: 'dropdown',
					label: 'Mode',
					choices: [
						{ id: 'step', label: 'Step by N channels' },
						{ id: 'set', label: 'Go to channel number' },
					],
					default: 'step',
				},
				{ id: 'value', type: 'number', label: 'N (step) or channel 1-4 (go to)', min: -4, max: 4, default: 1 },
				ticksOption,
			],
			callback: async (event) => {
				if (!self.ready) return
				const count = eqModel(self).channels
				if (count < 2) return
				const value = Number(event.options.value) * (event.options.mode === 'set' ? 1 : ticksOf(event))
				if (!Number.isFinite(value)) return
				const current = self.eqChannel ?? 0
				self.eqChannel =
					event.options.mode === 'set' ? clamp(Math.round(value) - 1, 0, count - 1) : (((current + Math.round(value)) % count) + count) % count
				await enqueue(self, 'channel', () => refreshSelected(self))
				// Other pages (inputs, delay, level, mute) show the same channel
				for (const listener of self.channelListeners ?? []) listener()
},
		},
		eq_knob_hold: {
			name: 'EQ dial: knob pushed / released (push-and-turn)',
			description:
				'Put on a knob press (pushed = yes) and on its release (pushed = no). Knob 1 then turns the shape while pushed; frequency and gain go into fast mode while their knob is pushed.',
			options: [
				{ id: 'knob', type: 'number', label: 'Knob number (1-4)', min: 1, max: 4, default: 1 },
				{ id: 'held', type: 'checkbox', label: 'Knob is pushed', default: true },
			],
			callback: async (event) => {
				const knob = Number(event.options.knob)
				self.eqKnobHeld[knob] = !!event.options.held
				self.eqKnobTurned[knob] = false
				self.checkFeedbacks('eq_fast')
			},
		},
		eq_sel_shape: {
			name: 'EQ dial: shape of the selected band (PEQ, Notch, low shelf, high shelf)',
			description: 'Steps through the shapes, PEQ on the left. Stops at both ends (no wrap). Negative = back.',
			options: [{ id: 'step', type: 'number', label: 'Step (negative = back)', min: -4, max: 4, default: 1 }, whenOption, ticksOption],
			callback: async (event) => {
				if (!self.ready) return
				if (!runsNow(self, event.options.when)) return
				const step = Math.round(Number(event.options.step)) * ticksOf(event)
				if (!Number.isFinite(step) || step === 0) return
				await enqueue(self, 'shape', async () => {
					const eq = await getBand(self, self.eqSelected)
					const b = await readBand(eq)
					// No wrap: the row stops at PEQ on the left and at the high shelf on the right. A band that is Off or
					// Asymmetric (not in the row) goes to PEQ, the default, on the first click.
					const i = SHAPE_CYCLE.indexOf(b.shape)
					const next = i < 0 ? SHAPE_CYCLE[0] : SHAPE_CYCLE[clamp(i + step, 0, SHAPE_CYCLE.length - 1)]
					if (next !== b.shape) await eq.SetShape(next)
					await refreshSelected(self)
				})
			},
		},
		eq_sel_enable: {
			name: 'EQ dial: switch the selected band on/off (R1 "On")',
			description:
				'Switches the band on or off like the On button in R1. The state is read back from the amp (method 4/19), so it also follows R1.',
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
				if (self.eqLongPressed) {
					self.eqLongPressed = false
					return
				}
				await enqueue(self, 'enable', async () => {
					const n = self.eqSelected
					const key = roleOf(self, n)
					const bypass = event.options.mode === 'toggle' ? !self.eqBypassed.has(key) : event.options.mode === 'off'
					await (await getBand(self, n)).SetBypass(bypass ? 0 : 1)
					if (bypass) self.eqBypassed.add(key)
					else self.eqBypassed.delete(key)
					await refreshSelected(self)
				})
			},
		},
		eq_sel_freq: {
			name: 'EQ dial: frequency of the selected band',
			description: 'Dial 2. Positive step = up, negative = down. Writes primary and secondary frequency like R1.',
			options: [
				{
					id: 'unit',
					type: 'dropdown',
					label: 'Step unit',
					choices: [
						{ id: 'octave', label: '1/N octave (constant musical step)' },
						{ id: 'hz', label: 'Hz (fixed step)' },
					],
					default: 'octave',
				},
				{ id: 'step', type: 'number', label: 'Step (negative = down). Octave: N of 1/N octave', min: -20000, max: 20000, default: 12 },
					accelOption(20),
			{ id: 'logSteps', type: 'number', label: 'Above 1 kHz: steps per octave', min: 12, max: 1000, default: 120 },
			...fastOptions(2, 10),
					ticksOption,
			],
			callback: async (event) => {
				if (!self.ready) return
				const step = Number(event.options.step)
				if (!Number.isFinite(step) || step === 0) return
				// Speed is measured when the click arrives, not when the amp gets to it
				const fast = fastOf(self, event)
			const k = accelFactor(self, 'freq', Math.sign(step), event.options.accel)
				await enqueue(self, 'frequency', async () => {
					const eq = await getBand(self, self.eqSelected)
					const b = await readBand(eq)
					if (b.shape === SHAPE_NONE) return
					// R1 steps whole Hz (1 Hz per click, 20 Hz - 20 kHz), so the Hz unit lands on whole numbers
					const raw =
						event.options.unit === 'hz'
							? stepHz(
								b.freq,
								Math.sign(step),
								Math.max(1, Math.round(Math.abs(step) * k * ticksOf(event) * fast)),
								Math.max(1, Math.round(Number(event.options.logSteps)) || 120),
							)
							: b.freq * Math.pow(2, k / step)
					const target = round(clamp(raw, b.fMin ?? 20, b.fMax ?? 20000), 2)
					if (target !== b.freq) await writeFrequency(eq, b.shape, target)
					await refreshSelected(self)
				})
			},
		},
		eq_sel_q: {
			name: 'EQ dial: Q of the selected band',
			description:
				'Dial 3. Each click multiplies Q by 2^(step/12), so the feel is the same at low and high Q. On shelving filters the dial sets the slope instead: 6, 12, 18, 24 dB/oct.',
			options: [{ id: 'step', type: 'number', label: 'Step (negative = lower Q / wider)', min: -48, max: 48, default: 1 }, accelOption(4), ticksOption],
			callback: async (event) => {
				if (!self.ready) return
				const step = Number(event.options.step)
				if (!Number.isFinite(step) || step === 0) return
				const k = accelFactor(self, 'q', Math.sign(step), event.options.accel) * ticksOf(event)
				await enqueue(self, 'Q', async () => {
					const eq = await getBand(self, self.eqSelected)
					const b = await readBand(eq)
					if (b.shape === SHAPE_NONE) return
					if (isShelf(b.shape)) {
						// Slope: one level per event (6, 12, 18, 24 dB/oct), stops at both ends
						const slope = clamp(b.slope + Math.sign(step) * Math.max(1, Math.round(ticksOf(event))), 1, SLOPE_DB.length)
						if (slope !== b.slope) await eq.SetPreSlope(slope)
						await refreshSelected(self)
						return
					}
					const target = round(clamp(b.q * Math.pow(2, (step * k) / 12), b.qMin ?? 0.5, b.qMax ?? 25), 2)
					if (target !== b.q) await eq.SetWidthParameter(target)
					await refreshSelected(self)
				})
			},
		},
		eq_sel_gain: {
			name: 'EQ dial: gain of the selected band',
			description: 'Dial 4. Step in dB (negative = down). Ignored for Off and Notch bands, which have no gain.',
			options: [{ id: 'step', type: 'number', label: 'Step in dB (negative = down)', min: -30, max: 30, default: 0.2 }, accelOption(10), ticksOption, ...fastOptions(4, 5)],
			callback: async (event) => {
				if (!self.ready) return
				const step = Number(event.options.step)
				if (!Number.isFinite(step) || step === 0) return
				const k = accelFactor(self, 'gain', Math.sign(step), event.options.accel) * ticksOf(event) * fastOf(self, event)
				await enqueue(self, 'gain', async () => {
					const eq = await getBand(self, self.eqSelected)
					const b = await readBand(eq)
					if (b.shape === SHAPE_NONE || b.shape === SHAPE_NOTCH) return
					const target = round(clamp(b.gain + step * k, b.gMin ?? -18, b.gMax ?? 12), 1)
					if (target !== b.gain) await eq.SetInbandGain(target)
					await refreshSelected(self)
				})
			},
		},
		eq_sel_reset: {
			name: 'EQ dial: reset a value of the selected band',
			description: 'For the dial press. Frequency 1000 Hz, Q 0.7, gain 0 dB, or the band selection back to EQ1.1.',
			options: [
				{
					id: 'which',
					type: 'dropdown',
					label: 'Reset',
					choices: [
						{ id: 'band', label: 'Band selection (to EQ1.1)' },
						{ id: 'freq', label: 'Frequency (1000 Hz)' },
						{ id: 'q', label: 'Q (0.7)' },
						{ id: 'gain', label: 'Gain (0 dB)' },
					],
					default: 'gain',
				},
				{ id: 'longPress', type: 'checkbox', label: 'Triggered by a long press (cancels the next release action)', default: false },
			],
			callback: async (event) => {
				if (!self.ready) return
				if (event.options.longPress) self.eqLongPressed = true
				if (event.options.which === 'band') self.eqSelected = 1
				await enqueue(self, 'reset', async () => {
					if (event.options.which !== 'band') {
						const eq = await getBand(self, self.eqSelected)
						const b = await readBand(eq)
						if (event.options.which === 'freq') await writeFrequency(eq, b.shape, DEFAULTS.freq)
						if (event.options.which === 'q') await eq.SetWidthParameter(DEFAULTS.q)
						if (event.options.which === 'gain') await eq.SetInbandGain(DEFAULTS.gain)
					}
					await refreshSelected(self)
				})
			},
		},
	}
}

// Blue like R1's switched-on buttons while the selected band changes the sound
export function eqDialFeedbacks(self) {
	return {
		eq_sel_active: {
			name: 'EQ dial: selected band is active',
			type: 'boolean',
			description: 'True when the band selected on the dials changes the sound. Blue (R1 style) by default.',
			defaultStyle: { bgcolor: R1_BLUE, color: combineRgb(255, 255, 255) },
			options: [],
			callback: () => self.getVariableValue('eq_sel_active') === 1,
		},
		...eqFastFeedback(self),
		eq_channel_is: {
			name: 'EQ dial: channel is the selected one (D90)',
			type: 'boolean',
			description: 'True while the given channel is the one the dials act on. Green (R1 group header) by default.',
			defaultStyle: { bgcolor: R1_GREEN, color: combineRgb(255, 255, 255) },
			options: [{ id: 'channel', type: 'number', label: 'Channel (1-4 = A-D)', min: 1, max: 4, default: 1 }],
			callback: (feedback) => (self.eqChannel ?? 0) + 1 === Number(feedback.options.channel),
		},
	}
}

// Different shade while a knob is pushed (fast mode on frequency and gain)
export const R1_BLUE_FAST = combineRgb(0x2f, 0xb4, 0xe0)
function eqFastFeedback(self) {
	return {
		eq_fast: {
			name: 'EQ dial: knob is pushed (fast mode)',
			type: 'boolean',
			description: 'True while the given knob is pushed in. Lighter blue by default.',
			defaultStyle: { bgcolor: R1_BLUE_FAST, color: combineRgb(255, 255, 255) },
			options: [{ id: 'knob', type: 'number', label: 'Knob number (1-4)', min: 1, max: 4, default: 2 }],
			callback: (feedback) => !!self.eqKnobHeld?.[Number(feedback.options.knob)],
		},
	}
}

// Show the first band as soon as the amp is connected
export function initEqDials(self) {
	self.eqSelected = 1
	self.eqChannel = 0
	self.channelListeners = []
	self.eqDialQueue = Promise.resolve()
	self.eqBypassed = new Set()
	self.eqKnobHeld = {}
	self.eqKnobTurned = {}
	self.eqLongPressed = false
	refreshSelected(self)
	loadFromAmp(self)
}

// Starts from what the amp really has: the bypass (On/Off) flag of every band, which the amp reports with method 4/19
// like R1 does, and then follows changes made elsewhere (R1, another controller) through the amp's own notifications.
async function loadFromAmp(self) {
	const device = self.remoteDevice
	try {
		const bypassed = new Set()
		let known = 0
		for (let ch = 0; ch < eqModel(self).channels; ch++) {
			for (let n = 1; n <= BAND_COUNT; n++) {
				try {
					const value = await (await getBand(self, n, ch)).GetBypass()
					known++
					if (Number(value?.value ?? value) === 0) bypassed.add(roleOf(self, n, ch))
				} catch (e) {
					if (n === 1 && ch === 0) throw e
				}
			}
		}
		if (self.remoteDevice !== device) return
		self.eqBypassed = bypassed
		self.log('info', `EQ dials: read ${known} bands from the amp, ${bypassed.size} switched off`)
		await refreshSelected(self)
	} catch (e) {
		self.log('warn', 'EQ dials: could not read the On/Off state of the bands, assuming all on: ' + (e?.message ?? e))
	}
	try {
		await subscribeChanges(self, device)
	} catch (e) {
		self.log('warn', 'EQ dials: could not follow changes made in R1: ' + (e?.message ?? e))
	}
}

const WATCHED = ['OnPreFrequencyChanged', 'OnShapeChanged', 'OnWidthParameterChanged', 'OnInbandGainChanged', 'OnPreSlopeChanged']

async function subscribeChanges(self, device) {
	let timer
	const refreshLater = () => {
		clearTimeout(timer)
		timer = setTimeout(() => {
			if (self.remoteDevice === device) enqueue(self, 'follow', () => refreshSelected(self))
		}, 150)
	}
	for (let ch = 0; ch < eqModel(self).channels; ch++) {
		for (let n = 1; n <= BAND_COUNT; n++) {
			const eq = await getBand(self, n, ch)
			const key = roleOf(self, n, ch)
			const selected = () => self.eqSelected === n && (self.eqChannel ?? 0) === ch
			for (const name of WATCHED) {
				await eq[name]?.subscribe?.(() => {
					if (self.remoteDevice === device && selected()) refreshLater()
				})
			}
			await eq.OnBypassChanged?.subscribe?.((value) => {
				if (self.remoteDevice !== device) return
				if (Number(value?.value ?? value) === 0) self.eqBypassed.add(key)
				else self.eqBypassed.delete(key)
				if (selected()) refreshLater()
			})
		}
	}
}
