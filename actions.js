import { Types, RemoteControlClasses } from 'aes70'
import { AmpPresets } from './amp_custom_class/amp-presets.js'
import { OcaFilterDB } from './amp_custom_class/eq/OcaFilterDB.js'
import {
	eqBandChoice,
	eqBandToObjKey,
	eqChoice,
	eqChoiceByPass,
	eqSlope,
	eqType,
	filterEQData,
	isJSON,
} from './helper.js'
import { OcaDBEQShape } from './amp_custom_class/eq/types/OcaDBEQShape.js'
import { OcaDBEQSlope } from './amp_custom_class/eq/types/OcaDBEQSlope.js'
import { eqDialActions, hasEqDials } from './eq_dials.js'
import { inputDialActions } from './input_dials.js'
import { operateDialActions } from './operate_dials.js'

export function updateA(self) {
	self.setActionDefinitions({
		...(hasEqDials(self.type) ? eqDialActions(self) : {}),
		...(hasEqDials(self.type) ? inputDialActions(self) : {}),
		...(hasEqDials(self.type) ? operateDialActions(self) : {}),
		power_action: {
			name: 'Change Power State',
			options: [
				{
					id: 'power',
					type: 'dropdown',
					label: 'State',
					choices: [
						{ id: 1, label: 'On' },
						{ id: 0, label: 'Off' },
						{ id: -1, label: 'Toggle' },
					],
					default: -1,
				},
			],
			callback: async (event) => {
				if (self.ready) {
					switch (event.options.power) {
						case 0:
							self.powerObj
								.SetPosition(0)
								.then(() => {
									self.log('info', 'Amp Power Off!')
								})
								.catch((err) => {
									self.log('error', err.toString())
								})
							break
						case 1:
							self.powerObj
								.SetPosition(1)
								.then(() => {
									self.log('info', 'Amp Power On!')
								})
								.catch((err) => {
									self.log('error', err.toString())
								})
							break
						case -1:
							self.powerObj
								.GetPosition()
								.then((v) => {
									switch (v.item(0)) {
										case 0:
											self.powerObj
												.SetPosition(1)
												.then(() => {
													self.log('info', 'Amp Power On!')
												})
												.catch((err) => {
													self.log('error', err.toString())
												})
											break
										case 1:
											self.powerObj
												.SetPosition(0)
												.then(() => {
													self.log('info', 'Amp Power Off!')
												})
												.catch((err) => {
													self.log('error', err.toString())
												})
											break
									}
								})
								.catch((err) => {
									self.log('error', err.toString())
								})
							break
					}
				}
			},
		},
		mute_action: {
			name: 'Mute Channel',
			options: [
				{
					id: 'mute',
					type: 'dropdown',
					label: 'Channel',
					choices: [
						{ id: 0, label: 'A' },
						{ id: 1, label: 'B' },
						{ id: 2, label: 'C' },
						{ id: 3, label: 'D' },
						{ id: -1, label: 'All' },
					],
					default: -1,
				},
			],
			callback: async (event) => {
				if (self.ready) {
					if (event.options.mute === -1) {
						self.muteObj.forEach((obj) => {
							obj
								.SetState(Types.OcaMuteState.Muted)
								.then(() => {
									self.log('info', 'Mute Ch: ' + numberToChar(event.options.mute))
								})
								.catch((err) => {
									self.log('error', err.toString())
								})
						})
					} else {
						self.getMuteObj(event.options.mute)
							.SetState(Types.OcaMuteState.Muted)
							.then(() => {
								self.log('info', 'Mute Ch: ' + numberToChar(event.options.mute))
							})
							.catch((err) => {
								self.log('error', err.toString())
							})
					}
				}
			},
		},
		unmute_action: {
			name: 'Unmute Channel',
			options: [
				{
					id: 'unmute',
					type: 'dropdown',
					label: 'Channel',
					choices: [
						{ id: 0, label: 'A' },
						{ id: 1, label: 'B' },
						{ id: 2, label: 'C' },
						{ id: 3, label: 'D' },
						{ id: -1, label: 'All' },
					],
					default: -1,
				},
			],
			callback: async (event) => {
				if (self.ready) {
					if (event.options.unmute === -1) {
						self.muteObj.forEach((obj) => {
							obj
								.SetState(Types.OcaMuteState.Unmuted)
								.then(() => {
									self.log('info', 'Unmute Ch: ' + numberToChar(event.options.unmute))
								})
								.catch((err) => {
									self.log('error', err.toString())
								})
						})
					} else {
						self.getMuteObj(event.options.unmute)
							.SetState(Types.OcaMuteState.Unmuted)
							.then(() => {
								self.log('info', 'Unmute Ch: ' + numberToChar(event.options.unmute))
							})
							.catch((err) => {
								self.log('error', err.toString())
							})
					}
				}
			},
		},
		bypass_eq: {
			name: 'EQ Off/On',
			options: [
				{
					id: 'channel',
					type: 'dropdown',
					label: 'Channel',
					choices: [
						{ id: 1, label: 'A' },
						{ id: 2, label: 'B' },
						{ id: 3, label: 'C' },
						{ id: 4, label: 'D' },
					],
					default: 1,
				},
				{
					id: 'eq',
					type: 'dropdown',
					label: 'EQ Number',
					choices: eqChoiceByPass(self.type),
					default: 'eq1',
				},
				{
					id: 'bypass_eq',
					type: 'checkbox',
					label: 'ON/OFF',
					default: false,
				},
			],
			callback: async (event) => {
				if (self.ready) {
					if (self.ampEQs.has(event.options.channel)) {
						self.ampEQs.get(event.options.channel)[event.options.eq].SetPosition(event.options.bypass_eq)
					}
				}
			},
		},
		bypass_eq_band: {
			name: 'EQ Band Off/On',
			options: [
				{
					id: 'channel',
					type: 'dropdown',
					label: 'Channel',
					choices: [
						{ id: 0, label: 'A' },
						{ id: 1, label: 'B' },
						{ id: 2, label: 'C' },
						{ id: 3, label: 'D' },
					],
					default: 0,
				},
				{
					id: 'eq',
					type: 'dropdown',
					label: 'EQ Number',
					choices: eqChoice(self.type),
					default: 0,
				},
				{
					id: 'eqband',
					type: 'dropdown',
					label: 'Band',
					choices: eqBandChoice(self.type),
					default: 1,
				},
				{
					id: 'bypass_band',
					type: 'checkbox',
					label: 'ON/OFF',
					default: false,
				},
			],
			callback: async (event) => {
				if (self.ready) {
					const bandCount = self.config.type === '5D' ? 8 : 16
					const channelOffset = bandCount * (self.config.type === '5D' ? 1 : 2)
					const bandID = event.options.eqband + event.options.eq * bandCount + event.options.channel * channelOffset
					self.log(
						'debug',
						event.options.eqband + ' : ' + event.options.eq + ' : ' + event.options.channel + ' : ' + bandCount,
					)
					let key = eqBandToObjKey(bandID, self.type)
					self.log('debug', key)
					if (self.ampEqAgents.get(key.toString()) !== undefined) {
						self.ampEqAgents.get(key.toString()).SetBypass(event.options.bypass_band)
					}
				}
			},
		},
		clear_eq_band: {
			name: 'EQ Clear Band',
			options: [
				{
					id: 'channel',
					type: 'dropdown',
					label: 'Channel',
					choices: [
						{ id: 0, label: 'A' },
						{ id: 1, label: 'B' },
						{ id: 2, label: 'C' },
						{ id: 3, label: 'D' },
					],
					default: 0,
				},
				{
					id: 'eq',
					type: 'dropdown',
					label: 'EQ Number',
					choices: eqChoice(self.type),
					default: 0,
				},
				{
					id: 'eqband',
					type: 'dropdown',
					label: 'Band',
					choices: eqBandChoice(self.type),
					default: 1,
				},
			],
			callback: async (event) => {
				if (self.ready) {
					const bandCount = self.config.type === '5D' ? 8 : 16
					const channelOffset = bandCount * (self.config.type === '5D' ? 1 : 2)
					const bandID = event.options.eqband + event.options.eq * bandCount + event.options.channel * channelOffset
					self.log(
						'debug',
						event.options.eqband + ' : ' + event.options.eq + ' : ' + event.options.channel + ' : ' + bandCount,
					)
					self.log('debug', event.options.eqband + event.options.eq * bandCount + event.options.channel * channelOffset)
					let key = eqBandToObjKey(bandID, self.type)
					self.log('debug', key)
					const eq = self.ampEqAgents.get(key.toString())
					if (eq instanceof OcaFilterDB) {
						eq.SetBypass(false)
						eq.SetShape(OcaDBEQShape.PEQ)
						eq.SetPreFrequency(1000)
						eq.SetInbandGain(0)
						eq.SetWidthParameter(0.7)
						eq.SetPreSlope(OcaDBEQSlope.SIX_dB)
						eq.SetSecFrequency(2000)
						eq.SetSecSlope(OcaDBEQSlope.SIX_dB)
					} else {
						self.log('warn', 'EQ band not found')
					}
				}
			},
		},
		clear_eq: {
			name: 'EQ Clear',
			options: [
				{
					id: 'channel',
					type: 'dropdown',
					label: 'Channel',
					choices: [
						{ id: 0, label: 'A' },
						{ id: 1, label: 'B' },
						{ id: 2, label: 'C' },
						{ id: 3, label: 'D' },
					],
					default: 0,
				},
				{
					id: 'eq',
					type: 'dropdown',
					label: 'EQ Number',
					choices: eqChoice(self.type),
					default: 0,
				},
			],
			callback: async (event) => {
				if (self.ready) {
					const bandCount = self.config.type === '5D' ? 8 : 16
					const channelOffset = bandCount * (self.config.type === '5D' ? 1 : 2)
					const bandID = 1 + event.options.eq * bandCount + event.options.channel * channelOffset

					for (let band = 0; band < bandCount; band++) {
						let key = eqBandToObjKey(bandID + band, self.type)
						self.log('debug', key)
						const eq = self.ampEqAgents.get(key.toString())
						if (eq instanceof OcaFilterDB) {
							eq.SetBypass(false)
							eq.SetShape(OcaDBEQShape.PEQ)
							eq.SetPreFrequency(1000)
							eq.SetInbandGain(0)
							eq.SetWidthParameter(0.7)
							eq.SetPreSlope(OcaDBEQSlope.SIX_dB)
							eq.SetSecFrequency(2000)
							eq.SetSecSlope(OcaDBEQSlope.SIX_dB)
						} else {
							self.log('warn', 'EQ band not found')
						}
					}
				}
			},
		},
		eq_set_band: {
			name: 'EQ Set Band',
			options: [
				{
					id: 'channel',
					type: 'dropdown',
					label: 'Channel',
					choices: [
						{ id: 0, label: 'A' },
						{ id: 1, label: 'B' },
						{ id: 2, label: 'C' },
						{ id: 3, label: 'D' },
					],
					default: 0,
				},
				{
					id: 'eq',
					type: 'dropdown',
					label: 'EQ Number',
					choices: eqChoice(self.type),
					default: 0,
				},
				{
					id: 'eqband',
					type: 'dropdown',
					label: 'Band',
					choices: eqBandChoice(self.type),
					default: 1,
				},
				{
					id: 'bypass_band',
					type: 'checkbox',
					label: 'ON/OFF',
					default: false,
				},
				{
					id: 'type',
					type: 'dropdown',
					label: 'Type',
					choices: eqType(),
					default: 1,
				},
				{
					id: 'freq1',
					type: 'number',
					label: 'Frequency 1',
					min: 20,
					max: 20000,
					default: 1000,
				},
				{
					id: 'freq2',
					type: 'number',
					label: 'Frequency 2',
					min: 20,
					max: 20000,
					default: 2000,
					isVisible: (options) => {
						return options.type === 5
					},
				},
				{
					id: 'q',
					type: 'number',
					label: 'Q',
					min: 0.5,
					max: 25,
					default: 0.7,
					isVisible: (options) => {
						return options.type === 1 || options.type === 2
					},
				},
				{
					id: 'slope1',
					type: 'dropdown',
					choices: eqSlope(),
					label: 'Slope 1',
					default: 1,
					isVisible: (options) => {
						return options.type === 3 || options.type === 4 || options.type === 5
					},
				},
				{
					id: 'slope2',
					type: 'dropdown',
					choices: eqSlope(),
					label: 'Slope 2',
					default: 1,
					isVisible: (options) => {
						return options.type === 5
					},
				},
				{
					id: 'gain',
					type: 'number',
					label: 'Gain',
					min: -18,
					max: 12,
					default: 0,
					isVisible: (options) => {
						return options.type !== 2
					},
				},
			],
			callback: async (event) => {
				if (self.ready) {
					const bandCount = self.config.type === '5D' ? 8 : 16
					const channelOffset = bandCount * (self.config.type === '5D' ? 1 : 2)
					const bandID = event.options.eqband + event.options.eq * bandCount + event.options.channel * channelOffset
					self.log(
						'debug',
						event.options.eqband + ' : ' + event.options.eq + ' : ' + event.options.channel + ' : ' + bandCount,
					)
					self.log('debug', event.options.eqband + event.options.eq * bandCount + event.options.channel * channelOffset)
					let key = eqBandToObjKey(bandID, self.type)
					self.log('debug', key)
					const eq = self.ampEqAgents.get(key.toString())
					if (eq instanceof OcaFilterDB) {
						eq.SetBypass(event.options.bypass_band)
						switch (event.options.type) {
							case 1:
								self.log('debug', 'PEQ')
								eq.SetShape(OcaDBEQShape.PEQ)
								eq.SetPreFrequency(event.options.freq1)
								eq.SetWidthParameter(event.options.q)
								eq.SetInbandGain(event.options.gain)
								eq.SetPreSlope(OcaDBEQSlope.SIX_dB)
								eq.SetSecFrequency(2000)
								eq.SetSecSlope(OcaDBEQSlope.SIX_dB)
								break
							case 2:
								self.log('debug', 'Notch')
								eq.SetShape(OcaDBEQShape.Notch)
								eq.SetPreFrequency(event.options.freq1)
								eq.SetWidthParameter(event.options.q)
								eq.SetInbandGain(0)
								eq.SetPreSlope(OcaDBEQSlope.SIX_dB)
								eq.SetSecFrequency(2000)
								eq.SetSecSlope(OcaDBEQSlope.SIX_dB)
								break
							case 3:
								self.log('debug', 'LowShelv')
								eq.SetShape(OcaDBEQShape.LowShelv)
								eq.SetPreFrequency(event.options.freq1)
								eq.SetWidthParameter(0.7)
								eq.SetInbandGain(event.options.gain)
								eq.SetPreSlope(event.options.slope1)
								eq.SetSecFrequency(2000)
								eq.SetSecSlope(OcaDBEQSlope.SIX_dB)
								break
							case 4:
								self.log('debug', 'HighShelv')
								eq.SetShape(OcaDBEQShape.HighShelv)
								eq.SetPreFrequency(event.options.freq1)
								eq.SetWidthParameter(0.7)
								eq.SetInbandGain(event.options.gain)
								eq.SetPreSlope(event.options.slope1)
								eq.SetSecFrequency(2000)
								eq.SetSecSlope(OcaDBEQSlope.SIX_dB)
								break
							case 5:
								self.log('debug', 'Asymetric')
								eq.SetShape(OcaDBEQShape.Asymetric)
								eq.SetPreFrequency(event.options.freq1)
								eq.SetWidthParameter(0.7)
								eq.SetInbandGain(event.options.gain)
								eq.SetPreSlope(event.options.slope1)
								eq.SetSecFrequency(event.options.freq2)
								eq.SetSecSlope(event.options.slope2)
								break
						}
					} else {
						self.log('warn', 'EQ band not found')
					}
				}
			},
		},
		eq_nudge_freq: {
			name: 'EQ Nudge Frequency',
			description:
				'Raises or lowers the (primary) frequency of one EQ band by a step. Made for Stream Deck+ dials: use a negative step for "turn left".',
			options: [
				{
					id: 'channel',
					type: 'dropdown',
					label: 'Channel',
					choices: [
						{ id: 0, label: 'A' },
						{ id: 1, label: 'B' },
						{ id: 2, label: 'C' },
						{ id: 3, label: 'D' },
					],
					default: 0,
				},
				{
					id: 'eq',
					type: 'dropdown',
					label: 'EQ Number',
					choices: eqChoice(self.type),
					default: 0,
				},
				{
					id: 'eqband',
					type: 'dropdown',
					label: 'Band',
					choices: eqBandChoice(self.type),
					default: 1,
				},
				{
					id: 'unit',
					type: 'dropdown',
					label: 'Step unit',
					choices: [
						{ id: 'octave', label: 'Fraction of an octave (1/N, constant musical step)' },
						{ id: 'hz', label: 'Hz (fixed step)' },
					],
					default: 'octave',
				},
				{
					id: 'step',
					type: 'number',
					label: 'Step (negative = down). Octave unit: N of 1/N octave, e.g. 12 = a semitone',
					min: -20000,
					max: 20000,
					default: 12,
				},
			],
			callback: async (event) => {
				if (!self.ready) return
				let key
				let eq
				if (self.type === 'U357N') {
					// U357N (seen in an R1 capture): 32 band objects Eq/Eq_Fg1..32 = 2 EQs x 16 bands, shared by channels A/B.
					// EQ2 band 1 is Eq_Fg17 (ONo 0x111087ff). Looked up by role name, so no channel/band remapping applies.
					const bandNo = event.options.eq * 16 + event.options.eqband
					key = 'U357N_Eq_Fg' + bandNo
					try {
						// Cache the role map per connection; a reconnect gives a new remoteDevice and refreshes it
						if (self.u357nRoleMap?.device !== self.remoteDevice) {
							self.u357nRoleMap = { device: self.remoteDevice, map: self.remoteDevice.get_role_map() }
						}
						eq = (await self.u357nRoleMap.map).get('Eq/Eq_Fg' + bandNo)
					} catch (e) {
						self.u357nRoleMap = undefined
						self.log('warn', 'EQ role map failed: ' + (e?.message ?? e))
						return
					}
				} else {
					const bandCount = self.config.type === '5D' ? 8 : 16
					const channelOffset = bandCount * (self.config.type === '5D' ? 1 : 2)
					const bandID = event.options.eqband + event.options.eq * bandCount + event.options.channel * channelOffset
					key = eqBandToObjKey(bandID, self.type).toString()
					eq = self.ampEqAgents.get(key)
				}
				if (!(eq instanceof OcaFilterDB)) {
					self.log('warn', 'EQ band not found')
					return
				}
				const step = Number(event.options.step)
				if (!Number.isFinite(step) || step === 0) return

				// Fast dial turns send several nudges at once: run them one after another per band,
				// so each one reads the value the previous one wrote.
				if (!self.eqNudgeQueue) self.eqNudgeQueue = new Map()
				const previous = self.eqNudgeQueue.get(key) ?? Promise.resolve()
				const next = previous
					.then(async () => {
						// GetPreFrequency returns the value plus the device's own minimum and maximum
						const reading = await eq.GetPreFrequency()
						const [current, min, max] = reading.values ?? reading
						let target
						if (event.options.unit === 'hz') {
							target = current + step
						} else {
							// 1/N octave: N = 12 gives +1/12 octave, N = -12 gives -1/12 octave (1/step keeps the sign)
							target = current * Math.pow(2, 1 / step)
						}
						const lo = Number.isFinite(min) ? min : 20
						const hi = Number.isFinite(max) ? max : 20000
						target = Math.min(hi, Math.max(lo, target))
						// Trim float noise only (1059.46309 -> 1059.46); R1 itself writes 1 Hz steps (1111, 1112, ...)
						target = Math.round(target * 100) / 100
						target = Math.min(hi, Math.max(lo, target))
						if (target !== current) await eq.SetPreFrequency(target)
					})
					.catch((e) => self.log('warn', 'EQ nudge failed: ' + (e?.message ?? e)))
				self.eqNudgeQueue.set(key, next)
				await next
			},
		},
		eq_set: {
			name: 'EQ Set All Bands',
			options: [
				{
					id: 'channel',
					type: 'dropdown',
					label: 'Channel',
					choices: [
						{ id: 0, label: 'A' },
						{ id: 1, label: 'B' },
						{ id: 2, label: 'C' },
						{ id: 3, label: 'D' },
					],
					default: 0,
				},
				{
					id: 'eq',
					type: 'dropdown',
					label: 'EQ Number',
					choices: eqChoice(self.type),
					default: 0,
				},
				{
					id: 'eqData',
					type: 'textinput',
					label: 'EQ Data',
					required: true,
					default: [],
				},
			],
			callback: async (event) => {
				if (!self.ready) {
					return
				}
				if (!isJSON(event.options.eqData)) {
					self.log('warn', 'Invalid JSON data')
					return
				}
				const data = JSON.parse(event.options.eqData)
				if (!Array.isArray(data)) {
					self.log('warn', 'Invalid JSON data')
					return
				}
				const bandCount = self.config.type === '5D' ? 8 : 16
				const eqData = filterEQData(self, data)
				const channelOffset = bandCount * (self.config.type === '5D' ? 1 : 2)
				const bandID = event.options.eq * bandCount + event.options.channel * channelOffset

				self.log('debug', 'yes')
				self.log(eqData)
				eqData.forEach((item) => {
					if (item.band > bandCount) {
						return
					}
					let key = eqBandToObjKey(bandID + item.band, self.type)
					self.log('debug', key)
					const eq = self.ampEqAgents.get(key.toString())
					if (eq instanceof OcaFilterDB) {
						eq.SetBypass(item.bypass)
						switch (item.type) {
							case 1:
								self.log('debug', 'PEQ')
								eq.SetShape(OcaDBEQShape.PEQ)
								eq.SetPreFrequency(item.freq1)
								eq.SetWidthParameter(item.q)
								eq.SetInbandGain(item.gain)
								eq.SetPreSlope(OcaDBEQSlope.SIX_dB)
								eq.SetSecFrequency(2000)
								eq.SetSecSlope(OcaDBEQSlope.SIX_dB)
								break
							case 2:
								self.log('debug', 'Notch')
								eq.SetShape(OcaDBEQShape.Notch)
								eq.SetPreFrequency(item.freq1)
								eq.SetWidthParameter(item.q)
								eq.SetInbandGain(0)
								eq.SetPreSlope(OcaDBEQSlope.SIX_dB)
								eq.SetSecFrequency(2000)
								eq.SetSecSlope(OcaDBEQSlope.SIX_dB)
								break
							case 3:
								self.log('debug', 'LowShelv')
								eq.SetShape(OcaDBEQShape.LowShelv)
								eq.SetPreFrequency(item.freq1)
								eq.SetWidthParameter(0.7)
								eq.SetInbandGain(item.gain)
								eq.SetPreSlope(item.slope1)
								eq.SetSecFrequency(2000)
								eq.SetSecSlope(OcaDBEQSlope.SIX_dB)
								break
							case 4:
								self.log('debug', 'HighShelv')
								eq.SetShape(OcaDBEQShape.HighShelv)
								eq.SetPreFrequency(item.freq1)
								eq.SetWidthParameter(0.7)
								eq.SetInbandGain(item.gain)
								eq.SetPreSlope(item.slope1)
								eq.SetSecFrequency(2000)
								eq.SetSecSlope(OcaDBEQSlope.SIX_dB)
								break
							case 5:
								self.log('debug', 'Asymetric')
								eq.SetShape(OcaDBEQShape.Asymetric)
								eq.SetPreFrequency(item.freq1)
								eq.SetWidthParameter(0.7)
								eq.SetInbandGain(item.gain)
								eq.SetPreSlope(item.slope1)
								eq.SetSecFrequency(item.freq2)
								eq.SetSecSlope(item.slope2)
								break
						}
					} else {
						self.log('warn', 'EQ band not found')
					}
				})
			},
		},
		bypass_delay: {
			name: 'Delay ON/OFF',
			options: [
				{
					id: 'channel',
					type: 'dropdown',
					label: 'Channel',
					choices: [
						{ id: 0, label: 'A' },
						{ id: 1, label: 'B' },
						{ id: 2, label: 'C' },
						{ id: 3, label: 'D' },
					],
					default: 0,
				},
				{
					id: 'bypass_delay',
					type: 'checkbox',
					label: 'ON/OFF',
					default: false,
				},
			],
			callback: async (event) => {
				if (self.ready) {
					self.setAmpDelayState(event.options.channel, event.options.bypass_delay)
				}
			},
		},
		set_delay: {
			name: 'Delay Set',
			options: [
				{
					id: 'channel',
					type: 'dropdown',
					label: 'Channel',
					choices: [
						{ id: 0, label: 'A' },
						{ id: 1, label: 'B' },
						{ id: 2, label: 'C' },
						{ id: 3, label: 'D' },
					],
					default: 0,
				},
				{
					id: 'delay',
					type: 'number',
					label: 'Delay Time (ms)',
					default: self.config.type === '5D' ? 1.1 : 0.3,
					min: self.config.type === '5D' ? 1.1 : 0.3,
					max: self.config.type === '5D' ? 300 : 10000,
				},
			],
			callback: async (event) => {
				if (self.ready) {
					self.setAmpDelay(event.options.channel, event.options.delay)
				}
			},
		},
		set_level: {
			name: 'Set Channel Level',
			options: [
				{
					id: 'channel',
					type: 'dropdown',
					label: 'Channel',
					choices: [
						{ id: 0, label: 'A' },
						{ id: 1, label: 'B' },
						{ id: 2, label: 'C' },
						{ id: 3, label: 'D' },
					],
					default: 0,
				},
				{
					id: 'Level',
					type: 'number',
					label: 'Level (dB)',
					default: 0.0,
					min: -57.5,
					max: 6.01,
				},
			],
			callback: async (event) => {
				if (self.ready) {
					self.setAmpChannelLevel(event.options.channel, event.options.Level)
				}
			},
		},
		set_inputgain_enable: {
			name: 'Input Gain Enable',
			options: [
				{
					id: 'bypass_gain',
					type: 'checkbox',
					label: 'ON/OFF',
					default: false,
				},
			],
			callback: async (event) => {
				if (self.ready) {
					self.setAmpInputGainEnable(event.options.bypass_gain)
				}
			},
		},
		toggelmute_action: {
			name: 'Toggle Mute Channel',
			options: [
				{
					id: 'togglemute',
					type: 'dropdown',
					label: 'Channel',
					choices: [
						{ id: 0, label: 'A' },
						{ id: 1, label: 'B' },
						{ id: 2, label: 'C' },
						{ id: 3, label: 'D' },
						{ id: -1, label: 'All' },
					],
					default: -1,
				},
			],
			callback: async (event) => {
				if (self.ready) {
					if (event.options.togglemute === -1) {
						self.muteObj.forEach((obj, index) => {
							obj
								.GetState()
								.then((v) => {
									if (v === Types.OcaMuteState.Muted) {
										obj
											.SetState(Types.OcaMuteState.Unmuted)
											.then(() => {
												self.log('info', 'Unmute Ch: ' + numberToChar(index))
											})
											.catch((err) => {
												self.log('error', err.toString())
											})
									} else {
										obj
											.SetState(Types.OcaMuteState.Muted)
											.then(() => {
												self.log('info', 'Mute Ch: ' + numberToChar(index))
											})
											.catch((err) => {
												self.log('error', err.toString())
											})
									}
								})
								.catch((err) => {
									self.log('error', err.toString())
								})
						})
					} else {
						self.getMuteObj(event.options.togglemute)
							.GetState()
							.then((v) => {
								if (v === Types.OcaMuteState.Muted) {
									self.getMuteObj(event.options.togglemute)
										.SetState(Types.OcaMuteState.Unmuted)
										.then(() => {
											self.log('info', 'Unmute Ch: ' + numberToChar(event.options.togglemute))
										})
										.catch((err) => {
											self.log('error', err.toString())
										})
								} else {
									self.getMuteObj(event.options.togglemute)
										.SetState(Types.OcaMuteState.Muted)
										.then(() => {
											self.log('info', 'Mute Ch: ' + numberToChar(event.options.togglemute))
										})
										.catch((err) => {
											self.log('error', err.toString())
										})
								}
							})
							.catch((err) => {
								self.log('error', err.toString())
							})
					}
				}
			},
		},
		reCallAmpPreset_action: {
			name: 'Recall Amp Preset',
			options: [
				{
					id: 'amp_preset',
					type: 'dropdown',
					label: 'AmpPreset Number',
					choices: [
						{ id: 1, label: '1' },
						{ id: 2, label: '2' },
						{ id: 3, label: '3' },
						{ id: 4, label: '4' },
						{ id: 5, label: '5' },
						{ id: 6, label: '6' },
						{ id: 7, label: '7' },
						{ id: 8, label: '8' },
						{ id: 9, label: '9' },
						{ id: 10, label: '10' },
						{ id: 11, label: '11' },
						{ id: 12, label: '12' },
						{ id: 13, label: '13' },
						{ id: 14, label: '14' },
						{ id: 15, label: '15' },
					],
					default: 1,
				},
			],
			callback: async (event) => {
				if (self.presetStates[event.options.amp_preset - 1]) {
					if (self.ampPresetAgent instanceof AmpPresets) {
						self.ampPresetAgent
							.SetPreset(event.options.amp_preset)
							.then(() => {
								self.log('info', 'Amp Preset ' + event.options.amp_preset + ' recalled successfully!')
							})
							.catch((err) => {
								self.log('error', 'Error recall Amp Preset:', err)
							})
					}
				} else {
					self.log(
						'info',
						'Selected preset cannot be recalled! \n No preset saved on slot: ' + event.options.amp_preset,
					)
				}
			},
		},
		loadAPpreset_action: {
			name: 'Load Array Processing Preset (D20)',
			options: [
				{
					id: 'APspeaker',
					type: 'dropdown',
					label: 'Speaker',
					choices: [
						{ id: 0, label: 'A' },
						{ id: 1, label: 'B' },
						{ id: 2, label: 'C' },
						{ id: 3, label: 'D' },
						{ id: -1, label: 'All' },
					],
					default: -1,
				},
				{
					id: 'APpreset',
					type: 'dropdown',
					label: 'Preset Number',
					choices: [
						{ id: 0, label: '1 (bypass)' },
						{ id: 1, label: '2' },
						{ id: 2, label: '3' },
						{ id: 3, label: '4' },
						{ id: 4, label: '5' },
						{ id: 5, label: '6' },
						{ id: 6, label: '7' },
						{ id: 7, label: '8' },
						{ id: 8, label: '9' },
						{ id: 9, label: '10' },
					],
					default: 0,
				},
			],
			callback: async (event) => {
				// ideally, one would not use the aes70 object numbers, but the roles ArrayProcessing/ArrayProcessing_Enable1 to 40 to be compatible with other amps, where Enable1 is speaker a preset 1, Enable5 speaker a preset 2 etc.
				const startONo = 269521410
				const channelOffset = 32768
				const presetOffset = 1048576
				try {
					if (event.options.APspeaker === -1) {
						// All speakers selected
						for (let i = 0; i < 4; i++) {
							const switchID = startONo + event.options.APpreset * presetOffset + i * channelOffset
							const fanSwitch = new RemoteControlClasses.OcaSwitch(switchID.toString(), self.remoteDevice)
							await fanSwitch.SetPosition(1)
							self.log('info', 'Switch ' + switchID + ' set to ON')
						}
					} else {
						// Individual speaker selected
						const switchID = startONo + event.options.APpreset * presetOffset + event.options.APspeaker * channelOffset
						const fanSwitch = new RemoteControlClasses.OcaSwitch(switchID.toString(), self.remoteDevice)
						await fanSwitch.SetPosition(1)
						self.log('info', 'Switch ' + switchID + ' set to ON')
					}
				} catch (error) {
					self.log('error', 'Error setting switch position:', error)
				}
				// }
			},
		},
	})
}

function numberToChar(num) {
	switch (num) {
		case 0:
			return 'A'
		case 1:
			return 'B'
		case 2:
			return 'C'
		case 3:
			return 'D'
		case -1:
			return 'All'
	}
}
