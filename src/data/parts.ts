// Spec sheet shown in the info panel. Values are published A320-family figures (CFM56-5B / sharklet variant);
// anything marked "verify" could not be confirmed from the supplied photos (see photo_manifest.json → unknowns).
export interface PartInfo { title: string; rows: [string, string][]; note?: string }
export const PARTS: Record<string, PartInfo> = {
  fuselage: { title: 'Fuselage', rows: [['Length', '37.57 m'], ['Outer diameter', '3.95 m (height 4.14 m)'], ['Passenger doors', '2 per side (+2 overwing exits per side)'], ['Windows (model)', '39 per side (verify vs. your aircraft)'], ['Livery', 'Silver/white upper, navy belly with triangular mesh']] },
  wing: { title: 'Wing', rows: [['Span (with sharklets)', '35.8 m'], ['Area', '122.6 m²'], ['LE sweep (¼ chord)', '25°'], ['Dihedral', '5°'], ['Fuel (wing + centre)', '≈ 24 000 L']] },
  sharklet: { title: 'Sharklet', rows: [['Height', '2.4 m'], ['Benefit', '≈ 3.5–4 % fuel-burn reduction'], ['Construction', 'Carbon-fibre composite']] },
  engine: { title: 'Turbofan (CFM56-5B)', rows: [['Fan blades', '36'], ['Fan diameter', '1.73 m'], ['Thrust', '22 000 – 33 000 lbf'], ['Bypass ratio', '≈ 5.5 : 1'], ['Stages', 'LPC 3 + HPC 9 · HPT 1 · LPT 4']], note: 'Model shows a simplified stage count (5 compressor + 3 turbine discs).' },
  verticalTail: { title: 'Vertical Stabiliser (Fin)', rows: [['Height above ground', '11.76 m (tail top)'], ['LE sweep', '35°'], ['Livery', 'Navy with yellow chevron mark']] },
  hStab: { title: 'Horizontal Stabiliser', rows: [['Span', '12.45 m'], ['Sweep', '29°'], ['Trim', 'Variable-incidence (THS)']] },
  noseGear: { title: 'Nose Landing Gear', rows: [['Wheels', '2'], ['Steering', 'Hydraulic, ±75°'], ['Retraction', 'Forward']] },
  mainGear: { title: 'Main Landing Gear', rows: [['Wheels per leg', '2'], ['Track', '7.59 m'], ['Wheelbase', '12.64 m'], ['Retraction', 'Inward']] },
  systems: { title: 'Hydraulic & wiring runs', rows: [['Green system', 'Engine-driven pump 1'], ['Blue system', 'Electric pump + RAT'], ['Yellow system', 'Engine 2 pump + electric pump'], ['Colours in model', 'Green / red / magenta / orange for readability']] },
  fuel: { title: 'Fuel tanks', rows: [['Wing tanks', '2 × inner/outer cells'], ['Centre tank', 'Aft of wing box'], ['Capacity', '≈ 23 860 L (standard)']] },
  avionics: { title: 'Avionics bay / APU', rows: [['Avionics', 'Forward belly rack'], ['APU', 'Tail cone']] },
  cabin: { title: 'Cabin', rows: [['Seats (model)', '28 rows × 6 = 168 (verify)'], ['Seat pitch', '0.76 m (30 in)'], ['Overhead bins', 'One bay per row']] },
  cockpit: { title: 'Cockpit', rows: [['Layout', 'Two-crew, sidestick, centre pedestal'], ['Displays', '6 LCD (EFIS/ECAM)']] },
  custom: { title: 'Imported model', rows: [['Source', 'User GLB']] },
};
