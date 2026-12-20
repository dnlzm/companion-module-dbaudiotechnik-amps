import { combineRgb } from '@companion-module/base'
import { R1_BLUE, R1_BLUE_FAST, R1_GREY, R1_TEXT } from './eq_dials.js'
import { OP_RED } from './operate_dials.js'

// Stream Deck+ presets for the U357N EQ (see eq_dials.js).
// Place the touch-strip tiles on the third row and the knobs on the fourth row (the dials), same columns.
//  - Knob 1: turn = band (EQ1.1-16, then EQ2.1-16, wrapping), push and turn = shape (PEQ, Notch, LoShelv, HiShelv, no
//    wrap). Knob 2 (frequency) and knob 4 (gain): push and turn = fast mode. Knob 3: Q. Nothing resets on a press.
//  - A tile shows the value in R1 style: grey panel, field name above the value, blue while the selected band is
//    active, lighter blue while its knob is pushed (fast mode). Touching tile 1 switches the band on/off (R1 "On").
//  - The Stream Deck+ reports a touch as press and release 20 ms apart, so a long press on a tile cannot be told
//    from a short one.
//  - A fast turn can arrive as one rotate event with several ticks; the turn actions get the count as $(this:delta).

export function updatePresets(self) {
	const presets = {}
	if (self.type === 'U357N') {
		const v = (name) => `$(${self.label}:${name})`
		const hold = (knob, held) => ({ actionId: 'eq_knob_hold', options: { knob, held } })
		const toggleOn = { actionId: 'eq_sel_enable', options: { mode: 'toggle' } }
		const white = combineRgb(255, 255, 255)
		const dials = [
			{
				id: 'band',
				name: 'band selection (push and turn: shape)',
				knob: 'Band',
				text: `${v('eq_sel_eqs_text')}\n${v('eq_sel_bandno_text')}\n${v('eq_sel_shape')}`,
				step: 1,
				rotate: (step) => [
					{ actionId: 'eq_sel_band', options: { mode: 'step', value: step, when: 'free', ticks: '$(this:delta)' } },
					{ actionId: 'eq_sel_shape', options: { step: Math.sign(step), when: 'held', ticks: '$(this:delta)' } },
				],
				tileDown: [toggleOn],
			},
			{
				id: 'freq',
				name: 'frequency (1 Hz below 1 kHz, 1/120 octave above; push and turn: fast)',
				knob: 'Freq',
				text: `Frequency\n${v('eq_sel_freq_text')}`,
				step: 1,
				rotate: (step) => [
					{
						actionId: 'eq_sel_freq',
						options: { unit: 'hz', step, accel: 20, logSteps: 120, fastKnob: 2, fastFactor: 10, ticks: '$(this:delta)' },
					},
				],
				fastKnob: 2,
			},
			{
				id: 'q',
				name: 'Q (slope 6/12/18/24 dB/oct on shelving filters)',
				knob: 'Q',
				text: `${v('eq_sel_q_title')}\n${v('eq_sel_q_text')}`,
				step: 1,
				rotate: (step) => [{ actionId: 'eq_sel_q', options: { step, accel: 4, ticks: '$(this:delta)' } }],
			},
			{
				id: 'gain',
				name: 'gain (0.2 dB per click, push and turn: fast)',
				knob: 'Gain',
				text: `Gain\n${v('eq_sel_gain_text')}`,
				step: 0.2,
				rotate: (step) => [
					{
						actionId: 'eq_sel_gain',
						options: { step, accel: 10, fastKnob: 4, fastFactor: 5, ticks: '$(this:delta)' },
					},
				],
				fastKnob: 4,
			},
		]
		dials.forEach((d, i) => {
			const feedbacks = [
				{ feedbackId: 'eq_sel_active', options: {}, style: { bgcolor: R1_BLUE, color: white } },
			]
			if (d.fastKnob) {
				feedbacks.push({ feedbackId: 'eq_fast', options: { knob: d.fastKnob }, style: { bgcolor: R1_BLUE_FAST, color: white } })
			}
			presets[`eq_tile_${i + 1}_${d.id}`] = {
				type: 'button',
				category: 'EQ touch strip (3rd row)',
				name: `Tile ${i + 1}: ${d.name}${d.tileDown ? ', touch = band on/off' : ''}`,
				style: { text: d.text, size: 'auto', color: R1_TEXT, bgcolor: R1_GREY, show_topbar: false },
				feedbacks,
				steps: [{ down: d.tileDown ?? [], up: [] }],
			}
			// Knobs 1, 2 and 4 report push and release, which the push-and-turn modes need; knob 3 has no press action
			const pushable = i !== 2
			presets[`eq_knob_${i + 1}_${d.id}`] = {
				type: 'button',
				category: 'EQ knobs (4th row)',
				name: `Knob ${i + 1}: ${d.name}`,
				style: { text: d.knob, size: 'auto', color: R1_TEXT, bgcolor: R1_GREY, show_topbar: false },
				options: { rotaryActions: true },
				feedbacks,
				steps: [
					{
						down: pushable ? [hold(i + 1, true)] : [],
						up: pushable ? [hold(i + 1, false)] : [],
						rotate_left: d.rotate(-d.step),
						rotate_right: d.rotate(d.step),
					},
				],
			}
		})

		// Operate page (see operate_dials.js): power and mute on keys, level tile and knob on the strip and dial row.
		const keyStyle = (text) => ({ text, size: 'auto', color: R1_TEXT, bgcolor: R1_GREY, show_topbar: false })
		presets.op_key_power = {
			type: 'button',
			category: 'Operate (page 1)',
			name: 'Key: power on/standby (blue = on)',
			style: keyStyle(`Power\n${v('op_power_text')}`),
			feedbacks: [{ feedbackId: 'PowerState', options: {}, style: { bgcolor: R1_BLUE, color: white } }],
			steps: [{ down: [{ actionId: 'power_action', options: { power: -1 } }], up: [] }],
		}
		presets.op_key_mute = {
			type: 'button',
			category: 'Operate (page 1)',
			name: 'Key: mute / unmute (red = muted)',
			style: keyStyle(`Mute\n${v('op_mute_text')}`),
			feedbacks: [{ feedbackId: 'ChannelState', options: { feedmute: 0 }, style: { bgcolor: OP_RED, color: white } }],
			steps: [{ down: [{ actionId: 'toggelmute_action', options: { togglemute: -1 } }], up: [] }],
		}
		presets.op_tile_level = {
			type: 'button',
			category: 'Operate (page 1)',
			name: 'Touch strip tile: amp level',
			style: keyStyle(`Level\n${v('op_level_text')}`),
			feedbacks: [],
			steps: [{ down: [], up: [] }],
		}
		presets.op_knob_level = {
			type: 'button',
			category: 'Operate (page 1)',
			name: 'Knob: amp level (0.5 dB per click, speed-up)',
			style: keyStyle('Level'),
			options: { rotaryActions: true },
			feedbacks: [],
			steps: [
				{
					down: [],
					up: [],
					rotate_left: [{ actionId: 'op_level', options: { step: -0.5, accel: 8, ticks: '$(this:delta)' } }],
					rotate_right: [{ actionId: 'op_level', options: { step: 0.5, accel: 8, ticks: '$(this:delta)' } }],
				},
			],
		}

		// Input pages (see input_dials.js). Page "Inputs": M1-M4. Page "A1 / Delay / CPL".
		// Touch tiles go on the third row, knobs on the fourth row, same columns.
		const on = (item) => ({ feedbackId: 'in_on', options: { item }, style: { bgcolor: R1_BLUE, color: white } })
		const gainRotate = (channel) => (step) => [{ actionId: 'in_gain', options: { channel, step, accel: 8, ticks: '$(this:delta)' } }]
		const inputs = [
			...['m1', 'm2', 'm3', 'm4'].map((id) => ({
				page: 'Inputs M1-M4',
				id,
				label: id.toUpperCase(),
				text: `${id.toUpperCase()} ${v(`in_${id}_talker`)}\n${v(`in_${id}_gain_text`)}`,
				tileDown: [{ actionId: 'in_toggle', options: { channel: id, mode: 'toggle' } }],
				feedback: on(id),
				step: 0.5,
				rotate: gainRotate(id),
				what: 'input gain',
			})),
			{
				page: 'A1, Delay, CPL',
				id: 'a1',
				label: 'A1',
				text: `A1\n${v('in_a1_gain_text')}`,
				tileDown: [{ actionId: 'in_toggle', options: { channel: 'a1', mode: 'toggle' } }],
				feedback: on('a1'),
				step: 0.5,
				rotate: gainRotate('a1'),
				what: 'input gain',
			},
			{
				page: 'A1, Delay, CPL',
				id: 'delay',
				label: 'Delay',
				text: `Delay\n${v('in_delay_text')}`,
				tileDown: [{ actionId: 'in_delay_toggle', options: { mode: 'toggle' } }],
				feedback: on('delay'),
				step: 1,
				rotate: (step) => [{ actionId: 'in_delay', options: { step, accel: 5, ticks: '$(this:delta)' } }],
				knobDown: [{ actionId: 'in_delay_toggle', options: { mode: 'toggle' } }],
				what: 'delay (push = on/off)',
			},
			{
				page: 'A1, Delay, CPL',
				id: 'cpl',
				label: 'CPL',
				text: `CPL\n${v('in_cpl_text')}`,
				step: 1,
				rotate: (step) => [{ actionId: 'in_cpl', options: { step, ticks: '$(this:delta)' } }],
				what: 'CPL -9..+5 dB',
			},
		]
		const pageIndex = {}
		for (const d of inputs) {
			const col = (pageIndex[d.page] = (pageIndex[d.page] ?? -1) + 1)
			presets[`in_tile_${d.id}`] = {
				type: 'button',
				category: `${d.page}: touch strip (3rd row)`,
				name: `Tile ${col + 1}: ${d.label}${d.tileDown ? ', touch = on/off' : ''}`,
				style: { text: d.text, size: 'auto', color: R1_TEXT, bgcolor: R1_GREY, show_topbar: false },
				feedbacks: d.feedback ? [d.feedback] : [],
				steps: [{ down: d.tileDown ?? [], up: [] }],
			}
			presets[`in_knob_${d.id}`] = {
				type: 'button',
				category: `${d.page}: knobs (4th row)`,
				name: `Knob ${col + 1}: ${d.label} ${d.what}`,
				style: { text: d.label, size: 'auto', color: R1_TEXT, bgcolor: R1_GREY, show_topbar: false },
				options: { rotaryActions: true },
				feedbacks: d.feedback ? [d.feedback] : [],
				steps: [{ down: d.knobDown ?? [], up: [], rotate_left: d.rotate(-d.step), rotate_right: d.rotate(d.step) }],
			}
		}
	}
	self.setPresetDefinitions(presets)
}
