
// --- LOCATIONS ---
export const INITIAL_LOCATIONS = [
    { id: 'loc-1', name: 'Acids Cabinet', type: 'Safety Cabinet' },
    { id: 'loc-2', name: 'Flammables Cabinet', type: 'Safety Cabinet' },
    { id: 'loc-3', name: 'Gen. Chem. Shelf A', type: 'Shelf' },
    { id: 'loc-4', name: 'Gen. Chem. Shelf B', type: 'Shelf' },
    { id: 'loc-5', name: 'Gen. Chem. Shelf C', type: 'Shelf' },
    { id: 'loc-6', name: 'Glassware Cupboard 1', type: 'Cupboard' },
    { id: 'loc-7', name: 'Glassware Cupboard 2', type: 'Cupboard' },
    { id: 'loc-8', name: 'Prep Room Fridge', type: 'Fridge' },
    { id: 'loc-9', name: 'Equipment Storage A', type: 'Shelf' },
    { id: 'loc-10', name: 'Equipment Storage B', type: 'Shelf' },
    { id: 'loc-11', name: 'Hazardous Waste', type: 'Bin' },
    { id: 'loc-12', name: 'Teacher Demo Bench', type: 'Bench' },
];

// --- USERS ---
export const INITIAL_USERS = [
    {
        id: 'user-1',
        username: 'admin',
        password: 'admin123',
        fullName: 'Dr. Sarah Connor',
        role: 'Admin',
        avatar: 'SC'
    },
    {
        id: 'user-2',
        username: 'jane',
        password: '<LOCAL_TEST_PASSWORD>',
        fullName: 'Jane Doe',
        role: 'Lab Technician',
        avatar: 'JD'
    },
    {
        id: 'user-3',
        username: 'john',
        password: '<LOCAL_TEST_PASSWORD>',
        fullName: 'John Smith',
        role: 'Science Teacher',
        avatar: 'JS'
    }
];

// --- ITEMS & LOTS GENERATION ---
const CATEGORIES = ['Reagent', 'Glassware', 'Equipment', 'Disposable'];
const UNITS = {
    'Reagent': ['L', 'g', 'mL', 'kg'],
    'Glassware': ['pcs', 'box'],
    'Equipment': ['pcs'],
    'Disposable': ['box', 'pack', 'pcs']
};

const RAW_ITEMS = [
    // Acids & Bases
    { name: 'Hydrochloric Acid 1M', cat: 'Reagent', unit: 'L', tags: ['Corrosive'], loc: 'loc-1' },
    { name: 'Hydrochloric Acid 0.1M', cat: 'Reagent', unit: 'L', tags: ['Corrosive'], loc: 'loc-1' },
    { name: 'Conc. Hydrochloric Acid', cat: 'Reagent', unit: 'L', tags: ['Corrosive', 'Toxic'], loc: 'loc-1' },
    { name: 'Sulfuric Acid 0.5M', cat: 'Reagent', unit: 'L', tags: ['Corrosive'], loc: 'loc-1' },
    { name: 'Conc. Sulfuric Acid', cat: 'Reagent', unit: 'L', tags: ['Corrosive'], loc: 'loc-1' },
    { name: 'Nitric Acid 2M', cat: 'Reagent', unit: 'L', tags: ['Corrosive', 'Oxidizer'], loc: 'loc-1' },
    { name: 'Acetic Acid 1M', cat: 'Reagent', unit: 'L', tags: ['Irritant'], loc: 'loc-1' },
    { name: 'Sodium Hydroxide 1M', cat: 'Reagent', unit: 'L', tags: ['Corrosive'], loc: 'loc-1' },
    { name: 'Sodium Hydroxide Pellets', cat: 'Reagent', unit: 'g', tags: ['Corrosive'], loc: 'loc-3' },
    { name: 'Ammonium Hydroxide', cat: 'Reagent', unit: 'L', tags: ['Corrosive', 'Toxic'], loc: 'loc-1' },
    { name: 'Calcium Hydroxide', cat: 'Reagent', unit: 'g', tags: ['Irritant'], loc: 'loc-3' },

    // Salts & Solids
    { name: 'Sodium Chloride', cat: 'Reagent', unit: 'g', tags: [], loc: 'loc-3' },
    { name: 'Copper(II) Sulfate Pentahydrate', cat: 'Reagent', unit: 'g', tags: ['Toxic', 'Env. Hazard'], loc: 'loc-3' },
    { name: 'Copper(II) Oxide', cat: 'Reagent', unit: 'g', tags: ['Harmful'], loc: 'loc-3' },
    { name: 'Zinc Powder', cat: 'Reagent', unit: 'g', tags: ['Flammable'], loc: 'loc-3' },
    { name: 'Magnesium Ribbon', cat: 'Reagent', unit: 'g', tags: ['Flammable'], loc: 'loc-3' },
    { name: 'Iron Filings', cat: 'Reagent', unit: 'g', tags: [], loc: 'loc-4' },
    { name: 'Calcium Carbonate Chips', cat: 'Reagent', unit: 'g', tags: [], loc: 'loc-4' },
    { name: 'Potassium Permanganate', cat: 'Reagent', unit: 'g', tags: ['Oxidizer'], loc: 'loc-3' },
    { name: 'Potassium Iodide', cat: 'Reagent', unit: 'g', tags: [], loc: 'loc-4' },
    { name: 'Silver Nitrate', cat: 'Reagent', unit: 'g', tags: ['Corrosive'], loc: 'loc-5' },
    { name: 'Sodium Bicarbonate', cat: 'Reagent', unit: 'g', tags: [], loc: 'loc-4' },
    { name: 'Sodium Carbonate', cat: 'Reagent', unit: 'g', tags: ['Irritant'], loc: 'loc-4' },
    { name: 'Aluminum Foil', cat: 'Reagent', unit: 'box', tags: [], loc: 'loc-4' },
    { name: 'Sulfur Powder', cat: 'Reagent', unit: 'g', tags: ['Flammable'], loc: 'loc-3' },
    { name: 'Manganese Dioxide', cat: 'Reagent', unit: 'g', tags: ['Harmful'], loc: 'loc-3' },
    { name: 'Sodium Thiosulfate', cat: 'Reagent', unit: 'g', tags: [], loc: 'loc-3' },

    // Solvents
    { name: 'Ethanol 95%', cat: 'Reagent', unit: 'L', tags: ['Flammable'], loc: 'loc-2' },
    { name: 'Methanol', cat: 'Reagent', unit: 'L', tags: ['Flammable', 'Toxic'], loc: 'loc-2' },
    { name: 'Acetone', cat: 'Reagent', unit: 'L', tags: ['Flammable'], loc: 'loc-2' },
    { name: 'Propanol', cat: 'Reagent', unit: 'L', tags: ['Flammable'], loc: 'loc-2' },
    { name: 'Distilled Water', cat: 'Reagent', unit: 'L', tags: [], loc: 'loc-5' },

    // Glassware
    { name: 'Beaker 50mL', cat: 'Glassware', unit: 'pcs', tags: [], loc: 'loc-6' },
    { name: 'Beaker 100mL', cat: 'Glassware', unit: 'pcs', tags: [], loc: 'loc-6' },
    { name: 'Beaker 250mL', cat: 'Glassware', unit: 'pcs', tags: [], loc: 'loc-6' },
    { name: 'Beaker 500mL', cat: 'Glassware', unit: 'pcs', tags: [], loc: 'loc-6' },
    { name: 'Beaker 1000mL', cat: 'Glassware', unit: 'pcs', tags: [], loc: 'loc-6' },
    { name: 'Erlenmeyer Flask 100mL', cat: 'Glassware', unit: 'pcs', tags: [], loc: 'loc-6' },
    { name: 'Erlenmeyer Flask 250mL', cat: 'Glassware', unit: 'pcs', tags: [], loc: 'loc-6' },
    { name: 'Test Tube 16x150mm', cat: 'Glassware', unit: 'pcs', tags: [], loc: 'loc-7' },
    { name: 'Boiling Tube', cat: 'Glassware', unit: 'pcs', tags: [], loc: 'loc-7' },
    { name: 'Measuring Cylinder 10mL', cat: 'Glassware', unit: 'pcs', tags: [], loc: 'loc-7' },
    { name: 'Measuring Cylinder 50mL', cat: 'Glassware', unit: 'pcs', tags: [], loc: 'loc-7' },
    { name: 'Measuring Cylinder 100mL', cat: 'Glassware', unit: 'pcs', tags: [], loc: 'loc-7' },
    { name: 'Glass Rod', cat: 'Glassware', unit: 'pcs', tags: [], loc: 'loc-7' },
    { name: 'Watch Glass', cat: 'Glassware', unit: 'pcs', tags: [], loc: 'loc-7' },
    { name: 'Petri Dish (Glass)', cat: 'Glassware', unit: 'pcs', tags: [], loc: 'loc-7' },
    { name: 'Pipette 10mL', cat: 'Glassware', unit: 'pcs', tags: [], loc: 'loc-7' },
    { name: 'Burette 50mL', cat: 'Glassware', unit: 'pcs', tags: [], loc: 'loc-7' },
    { name: 'Volumetric Flask 250mL', cat: 'Glassware', unit: 'pcs', tags: [], loc: 'loc-6' },
    { name: 'Funnel 75mm', cat: 'Glassware', unit: 'pcs', tags: [], loc: 'loc-7' },

    // Equipment
    { name: 'Bunsen Burner', cat: 'Equipment', unit: 'pcs', tags: [], loc: 'loc-9' },
    { name: 'Tripod Stand', cat: 'Equipment', unit: 'pcs', tags: [], loc: 'loc-9' },
    { name: 'Wire Gauze', cat: 'Equipment', unit: 'pcs', tags: [], loc: 'loc-9' },
    { name: 'Retort Stand', cat: 'Equipment', unit: 'pcs', tags: [], loc: 'loc-9' },
    { name: 'Clamp and Bosshead', cat: 'Equipment', unit: 'pcs', tags: [], loc: 'loc-9' },
    { name: 'Test Tube Rack', cat: 'Equipment', unit: 'pcs', tags: [], loc: 'loc-10' },
    { name: 'Test Tube Holder', cat: 'Equipment', unit: 'pcs', tags: [], loc: 'loc-10' },
    { name: 'Tongs (Crucible)', cat: 'Equipment', unit: 'pcs', tags: [], loc: 'loc-10' },
    { name: 'Spatula (Metal)', cat: 'Equipment', unit: 'pcs', tags: [], loc: 'loc-10' },
    { name: 'Digital Balance (2dp)', cat: 'Equipment', unit: 'pcs', tags: [], loc: 'loc-12' },
    { name: 'Thermometer (-10 to 110C)', cat: 'Equipment', unit: 'pcs', tags: [], loc: 'loc-10' },
    { name: 'Stopwatch', cat: 'Equipment', unit: 'pcs', tags: [], loc: 'loc-10' },
    { name: 'Microscope (Student)', cat: 'Equipment', unit: 'pcs', tags: [], loc: 'loc-12' },
    { name: 'Microscope Slides', cat: 'Equipment', unit: 'box', tags: [], loc: 'loc-12' },
    { name: 'Power Supply (DC)', cat: 'Equipment', unit: 'pcs', tags: [], loc: 'loc-12' },
    { name: 'Multimeter', cat: 'Equipment', unit: 'pcs', tags: [], loc: 'loc-12' },
    { name: 'Alligator Wires', cat: 'Equipment', unit: 'pack', tags: [], loc: 'loc-12' },
    { name: 'Magnet (Bar)', cat: 'Equipment', unit: 'pcs', tags: [], loc: 'loc-10' },
    { name: 'Ray Box', cat: 'Equipment', unit: 'pcs', tags: [], loc: 'loc-12' },

    // Disposables
    { name: 'Filter Paper (Grade 1)', cat: 'Disposable', unit: 'box', tags: [], loc: 'loc-4' },
    { name: 'Litmus Paper (Blue)', cat: 'Disposable', unit: 'pack', tags: [], loc: 'loc-4' },
    { name: 'Litmus Paper (Red)', cat: 'Disposable', unit: 'pack', tags: [], loc: 'loc-4' },
    { name: 'Universal Indicator Paper', cat: 'Disposable', unit: 'pack', tags: [], loc: 'loc-4' },
    { name: 'Nitrile Gloves (M)', cat: 'Disposable', unit: 'box', tags: [], loc: 'loc-5' },
    { name: 'Nitrile Gloves (L)', cat: 'Disposable', unit: 'box', tags: [], loc: 'loc-5' },
    { name: 'Safety Goggles', cat: 'Equipment', unit: 'pcs', tags: [], loc: 'loc-11' },
    { name: 'Wooden Splints', cat: 'Disposable', unit: 'box', tags: [], loc: 'loc-5' },
    { name: 'Dropper (Plastic)', cat: 'Disposable', unit: 'box', tags: [], loc: 'loc-5' },
    { name: 'Weighing Boats', cat: 'Disposable', unit: 'pack', tags: [], loc: 'loc-5' },
    { name: 'Parafilm', cat: 'Disposable', unit: 'roll', tags: [], loc: 'loc-5' },
    { name: 'Matches', cat: 'Disposable', unit: 'box', tags: ['Flammable'], loc: 'loc-2' },
];

// Generate 100+ items by procedurally padding if needed, but the list above is around ~70. 
// Let's replicate some common things with variants to hit 100+.
const EXTRA_ITEMS = [
    { name: 'Colorimeter', cat: 'Equipment', unit: 'pcs', loc: 'loc-12' },
    { name: 'Data Logger Interface', cat: 'Equipment', unit: 'pcs', loc: 'loc-12' },
    { name: 'pH Sensor', cat: 'Equipment', unit: 'pcs', loc: 'loc-12' },
    { name: 'Temp Sensor', cat: 'Equipment', unit: 'pcs', loc: 'loc-12' },
    { name: 'Voltage Sensor', cat: 'Equipment', unit: 'pcs', loc: 'loc-12' },
    { name: 'Force Sensor', cat: 'Equipment', unit: 'pcs', loc: 'loc-12' },
    { name: 'Motion Detector', cat: 'Equipment', unit: 'pcs', loc: 'loc-12' },
    { name: 'Scalpel', cat: 'Equipment', unit: 'pcs', loc: 'loc-10' },
    { name: 'Forceps', cat: 'Equipment', unit: 'pcs', loc: 'loc-10' },
    { name: 'Scissors', cat: 'Equipment', unit: 'pcs', loc: 'loc-10' },
    { name: 'Inoculating Loop', cat: 'Equipment', unit: 'pcs', loc: 'loc-10' },
    { name: 'Agar Powder', cat: 'Reagent', unit: 'g', loc: 'loc-8' },
    { name: 'Nutrient Broth', cat: 'Reagent', unit: 'g', loc: 'loc-8' },
    { name: 'Bromothymol Blue', cat: 'Reagent', unit: 'L', width: 'loc-3' },
    { name: 'Phenolphthalein', cat: 'Reagent', unit: 'L', loc: 'loc-3' },
    { name: 'Methyl Orange', cat: 'Reagent', unit: 'L', loc: 'loc-3' },
    { name: 'Iodine Solution', cat: 'Reagent', unit: 'L', loc: 'loc-3' },
    { name: 'Benedicts Solution', cat: 'Reagent', unit: 'L', loc: 'loc-3' },
    { name: 'Biuret Reagent', cat: 'Reagent', unit: 'L', loc: 'loc-3' },
    { name: 'Sudan III Stain', cat: 'Reagent', unit: 'L', loc: 'loc-3' },
    { name: 'Mylene Blue', cat: 'Reagent', unit: 'L', loc: 'loc-3' },
    { name: 'Eosin Y', cat: 'Reagent', unit: 'g', loc: 'loc-3' },
    { name: 'Crystal Violet', cat: 'Reagent', unit: 'g', loc: 'loc-3' },
    { name: 'Safranin', cat: 'Reagent', unit: 'g', loc: 'loc-3' },
    { name: 'Cuvettes', cat: 'Disposable', unit: 'box', loc: 'loc-5' },
    { name: 'Lens Tissue', cat: 'Disposable', unit: 'pack', loc: 'loc-5' },
    { name: 'Cotton Wool', cat: 'Disposable', unit: 'pack', loc: 'loc-5' },
    { name: 'Aluminum Strips', cat: 'Reagent', unit: 'pcs', loc: 'loc-4' },
    { name: 'Copper Strips', cat: 'Reagent', unit: 'pcs', loc: 'loc-4' },
    { name: 'Zinc Strips', cat: 'Reagent', unit: 'pcs', loc: 'loc-4' },
    { name: 'Lead Strips', cat: 'Reagent', unit: 'pcs', loc: 'loc-4' },
    { name: 'Electrolysis Cell', cat: 'Equipment', unit: 'pcs', loc: 'loc-9' },
    { name: 'Carbon Electrodes', cat: 'Equipment', unit: 'pcs', loc: 'loc-9' },
];

const ALL_ITEM_TEMPLATES = [...RAW_ITEMS, ...EXTRA_ITEMS];

const TAG_TO_GHS = {
    'Explosive': 'GHS01',
    'Flammable': 'GHS02',
    'Oxidizer': 'GHS03',
    'Compressed Gas': 'GHS04',
    'Corrosive': 'GHS05',
    'Toxic': 'GHS06',
    'Harmful': 'GHS07',
    'Irritant': 'GHS07',
    'Health Hazard': 'GHS08',
    'Env. Hazard': 'GHS09'
};

export const INITIAL_ITEMS = ALL_ITEM_TEMPLATES.map((tpl, index) => ({
    id: `item-${index + 1}`,
    name: tpl.name,
    category: tpl.cat,
    unit: tpl.unit,
    hazardTags: tpl.tags || [],
    ghsIds: (tpl.tags || []).map(tag => TAG_TO_GHS[tag]).filter(Boolean),
    preferredStorage: tpl.loc || 'loc-3',
    sdsUrl: Math.random() > 0.3 ? 'https://example.com/sds-sample.pdf' : null
}));

export const INITIAL_LOTS = INITIAL_ITEMS.map((item, index) => {
    // Randomize stock levels: some 0 (low), some high
    const randomQty = Math.random() > 0.8 ? 0 : Math.floor(Math.random() * 50) + 1;
    const isLow = randomQty < 5;

    // Create 1 or 2 lots per item
    return {
        id: `lot-${index + 1}`,
        itemId: item.id,
        quantity: randomQty,
        locationId: item.preferredStorage,
        receivedDate: '2023-09-01',
        expiryDate: item.category === 'Reagent' ? '2025-12-31' : null
    };
});

// Create a few shortage specifically for the demo modules to retain functionality
// Items needed: Hydrochloric Acid 1M (item-0 -> item-1), Sodium Hydroxide 1M (item-7 -> item-8)
// We need to ensure specific IDs map to the Requirements in Modules, or update Modules to use named lookups.
// The current mockData used hardcoded IDs like 'item-1'. 
// My new generated IDs are `item-1`, `item-2`... based on order.
// 'Hydrochloric Acid 1M' is index 0 -> `item-1`.
// 'Sodium Hydroxide 1M' is index 7 -> `item-8`.
// 'Beaker 250mL' is index 16 -> `item-17`.
// 'Copper Sulfate' (Copper(II) Sulfate Pentahydrate) is index 12 -> `item-13`.
// 'Ethanol 95%' is index 27 -> `item-28`.

// I will update the INITIAL_MODULES to use these new IDs or find them dynamically?
// Dynamic finding in mock data isn't ideal for persistence. 
// I will override the quantities for these critical items to ensure the Curriculum Dashboard looks interesting (some ready, some not).

// Force specific stock for Demo:
const setStock = (name, qty) => {
    const item = INITIAL_ITEMS.find(i => i.name === name);
    if (item) {
        const lot = INITIAL_LOTS.find(l => l.itemId === item.id);
        if (lot) lot.quantity = qty;
    }
};

setStock('Hydrochloric Acid 1M', 10); // Ready
setStock('Sodium Hydroxide 1M', 0.5); // Low
setStock('Beaker 250mL', 100); // Ready
setStock('Copper(II) Sulfate Pentahydrate', 500); // Ready

export const INITIAL_MODULES = [
    {
        id: 'mod-1',
        name: 'Acid-Base Titration',
        description: 'Students learn to determine concentration of an acid using a standard base.',
        gradeLevel: 'Grade 10',
        experiments: ['exp-1']
    },
    {
        id: 'mod-2',
        name: 'Rates of Reaction',
        description: 'Investigating factors affecting reaction rate: temperature, surface area, concentration.',
        gradeLevel: 'Grade 11',
        experiments: ['exp-2']
    },
    {
        id: 'mod-3',
        name: 'Flame Tests',
        description: 'Identifying metal ions by the color of flame they produce.',
        gradeLevel: 'Grade 9',
        experiments: ['exp-3']
    },
    {
        id: 'mod-4',
        name: 'Photosynthesis Investigation',
        description: 'Measuring oxygen production in Elodea plants under different light intensities.',
        gradeLevel: 'Grade 10',
        experiments: ['exp-4']
    }
];

// Helper to find ID by name for readable requirements
const findId = (partialName) => {
    const item = INITIAL_ITEMS.find(i => i.name.includes(partialName));
    return item ? item.id : 'item-unknown';
};

export const INITIAL_EXPERIMENTS = [
    {
        id: 'exp-1',
        moduleId: 'mod-1',
        name: 'Titration of HCl with NaOH',
        requirements: [
            { itemId: findId('Hydrochloric Acid 1M'), quantity: 0.05, unit: 'L', type: 'per-group', groupSize: 3, isConsumable: true },
            { itemId: findId('Beaker 250mL'), quantity: 2, unit: 'pcs', type: 'per-group', groupSize: 3, isConsumable: false },
            { itemId: findId('Sodium Hydroxide 1M'), quantity: 0.05, unit: 'L', type: 'per-group', groupSize: 3, isConsumable: true },
        ],
        protocol: [
            "**Preparation:** Ensure all glassware is clean and dry. Standardize the NaQH solution if precise molarity is unknown (optional for this level).",
            "**Burette Setup:** Rinse a 50mL burette with deionized water, then with a small amount of the 0.1M NaOH solution. Fill the burette with NaOH solution above the zero mark, clamp vertically, and drain to the 0.00mL mark ensuring the tip is filled and free of bubbles.",
            "**Sample Preparation:** Using a volumetric pipette, transfer exactly 10.00mL of the unknown HCl solution into a clean 250mL Erlenmeyer flask.",
            "**Indicator:** Add 3 drops of Phenolphthalein indicator to the flask. The solution should remain colorless in acidic conditions.",
            "**Rough Titration:** Place the flask on a white tile under the burette. Add NaOH in 1-2mL increments with constant swirling until a permanent pink color appears. Note this volume as the upper limit.",
            "**Precision Titration:** Reset the burette or note the starting volume. Repeat the sample preparation with a fresh HCl aliquot.",
            "**Endpoint Approach:** Add NaOH rapidly to within 2mL of the rough endpoint, then switch to adding dropwise.",
            "**The Endpoint:** Continue dropwise addition with vigorous swirling. Rinse the inside walls of the flask with a wash bottle. The endpoint is reached when a single drop turns the solution a faint, permanent pale pink (persisting >30 seconds).",
            "**Calculation:** Record final volume to two decimal places. Calculate Molarity: M(acid) = (M(base) × V(base)) / V(acid)."
        ],
        safety: {
            recognize: [
                "**Hydrochloric Acid (HCl):** Corrosive irritant. Liberates toxic fumes if concentrated.",
                "**Sodium Hydroxide (NaOH):** Strong base, highly corrosive to skin and eyes.",
                "**Glassware:** Breakage can cause sharps injuries.",
                "**Phenolphthalein:** Alcohol-based solution is flammable."
            ],
            assess: [
                "**High Risk:** Eye contact with NaOH causes rapid, irreversible damage.",
                "**Medium Risk:** Acid spills on skin cause burns.",
                "**Low Risk:** Inhalation of dilute fumes in a well-ventilated lab."
            ],
            minimize: [
                "**PPE:** Safety goggles (splash resistant) and nitrile gloves MUST be worn at all times.",
                "**Technique:** Fill burettes at eye level or lower the clamp (do not pour above head height). use a funnel.",
                "**Spills:** Neutralize acid spills with baking soda; base spills with dilute acetic acid or commercial spill kit."
            ],
            prepare: [
                "**Eye Wash:** Locate nearest station. Flush for 15 mins if exposure occurs.",
                "**Broken Glass:** Do not use hands. Use brush and dustpan. Dispose in Sharps container."
            ]
        },
        media: {
            video: "https://www.youtube.com/embed/g8RkArkhCzw",
            image: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3a/Titration_Apparatus.png/400px-Titration_Apparatus.png",
            graph: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/23/Titration_Curve_Strong_Acid_Strong_Base.svg/600px-Titration_Curve_Strong_Acid_Strong_Base.svg.png"
        }
    },
    {
        id: 'exp-2',
        moduleId: 'mod-2',
        name: 'Iodine Clock Reaction',
        requirements: [
            { itemId: findId('Sodium Thiosulfate'), quantity: 5, unit: 'g', type: 'per-student', isConsumable: true },
            { itemId: findId('Beaker 250mL'), quantity: 3, unit: 'pcs', type: 'per-group', groupSize: 4, isConsumable: false },
            { itemId: findId('Test Tube'), quantity: 6, unit: 'pcs', type: 'per-group', groupSize: 4, isConsumable: false }
        ],
        protocol: [
            "**Reagent Prep:** Solution A (Potassium Iodide + Sodium Thiosulfate) and Solution B (Starch + Potassium Persulfate) should be prepared fresh. Ensure temperature equilibrium.",
            "**Baseline Run:** Measure exactly 10mL of Solution A into a beaker.",
            "**Reaction Start:** Measure 10mL of Solution B. Pour B into A and IMMEDIATELY start the stopwatch. Swirl once to mix.",
            "**Observation:** Watch the solution against a white background. Wait for the sudden appearance of the dark blue/black complex.",
            "**Timing:** Stop the stopwatch the instant the color changes. Record time (t). Rate is proportional to 1/t.",
            "**Concentration Variant:** Dilute Solution B with distilled water (e.g., 8mL B + 2mL water) to effectively lower Persulfate concentration. Repeat reaction with 10mL A.",
            "**Temperature Variant:** (Optional) Heat aliquots of A and B in a water bath to 30°C or 40°C before mixing.",
            "**Analysis:** Plot Rate (1/t) vs Concentration or ln(Rate) vs 1/T for Arrhenius plots."
        ],
        safety: {
            recognize: [
                "**Potassium Persulfate:** Oxidizer. May intensify fire. Harmful if swallowed.",
                "**Iodine (generated):** Stains skin and clothing brown.",
                "**Sodium Thiosulfate:** Low toxicity but releases SO2 gas if acidified."
            ],
            assess: [
                "**Medium Risk:** Oxidizers incompatible with organic reducing agents.",
                "**Low Risk:** Staining is cosmetic inconvenience but avoidable."
            ],
            minimize: [
                "**Waste:** Do not pour iodine solutions down the sink without reduction (add thiosulfate until colorless).",
                "**PPE:** Wear aprons to protect clothing from staining."
            ],
            prepare: [
                "**Skin Contact:** Wash immediately with soap and water.",
                "**Spills:** Absorb with paper towels. If dark iodine spill, decolorize with thiosulfate solution first."
            ]
        },
        media: {
            video: "",
            image: "https://example.com/iodine_clock.png",
            graph: ""
        }
    },
    {
        id: 'exp-3',
        moduleId: 'mod-3',
        name: 'Metal Ion Flame Test',
        requirements: [
            { itemId: findId('Hydrochloric Acid 1M'), quantity: 0.01, unit: 'L', type: 'per-group', groupSize: 2, isConsumable: true },
            { itemId: findId('Bunsen Burner'), quantity: 1, unit: 'pcs', type: 'per-group', groupSize: 2, isConsumable: false },
            { itemId: findId('Copper(II) Sulfate'), quantity: 1, unit: 'g', type: 'per-group', groupSize: 2, isConsumable: true }
        ],
        protocol: [
            "**Safety Check:** Ensure gas supply is secure and Bunsen burner air hole is closed before lighting.",
            "**Flame Setup:** Light burner and adjust to a non-luminous (roaring blue) flame. This minimizes background color.",
            "**Cleaning Loop:** Dip the nichrome wire loop into concentrated HCl. Heat in the flame until it glows red and no color is imparted. Repeat until clean.",
            "**Sampling:** Dip clean loop back into HCl, then pick up a small amount of solid salt sample.",
            "**Testing:** Place the loop at the edge of the inner blue cone (hottest part).",
            "**Observation:** Observe the immediate flash of color. (Li+=Red, Na+=Yellow/Orange, K+=Lilac, Cu2+=Blue/Green, Sr2+=Crimson).",
            "**Cleaning:** Clean loop thoroughly with HCl between EVERY sample to avoid cross-contamination.",
            "**Cobalt Glass:** Use cobalt blue glass to view Potassium flame if Sodium (orange) contamination is preventing checking for lilac."
        ],
        safety: {
            recognize: [
                "**Bunsen Burner:** Open flame, fire risk.",
                "**Concentrated HCl:** Extremely corrosive, pungent fumes.",
                "**Hot Metal:** Wire loop retains heat without visual signs."
            ],
            assess: [
                "**High Risk:** Severe burns from flame or hot wire.",
                "**High Risk:** Inhalation of HCl fumes causes respiratory damage.",
                "**Medium Risk:** Hair/Clothing catching fire."
            ],
            minimize: [
                "**Hair:** MUST be tied back.",
                "**Burner:** Turn to yellow safety flame when not actively testing.",
                "**Fume Hood:** Perform loop cleaning in fume hood if possible due to HCl fumes.",
                "**Cooling:** Allow loop to cool on heat-proof mat."
            ],
            prepare: [
                "**Fire:** Know location of fire blanket and extinguisher.",
                "**Burns:** Run under cold water for 20 minutes immediately."
            ]
        },
        media: {
            video: "",
            image: "",
            graph: ""
        }
    },
    {
        id: 'exp-4',
        moduleId: 'mod-4',
        name: 'Elodea Oxygen Production',
        requirements: [
            { itemId: findId('Beaker 500mL'), quantity: 1, unit: 'pcs', type: 'per-group', groupSize: 3, isConsumable: false },
            { itemId: findId('Test Tube'), quantity: 1, unit: 'pcs', type: 'per-group', groupSize: 3, isConsumable: false }
        ],
        protocol: [
            "**Water Bath:** Prepare a large beaker of water to act as a heat sink between the lamp and the plant (prevents temperature affecting rate).",
            "**Plant Prep:** Cut a 7cm sprig of Elodea. Cut the stem diagonally underwater to prevent air locks.",
            "**Setup:** Place Elodea cut-end up in a boiling tube containing 0.2% Sodium Bicarbonate solution (CO2 source).",
            "**Acclimatization:** Place tube in rack at 10cm distance from LED lamp. Switch off room lights. Allow 5 minutes to adjust.",
            "**Measurement:** Start stopwatch. Count oxygen bubbles emerging from the cut stem for 3 minutes. Calculate bubbles/minute.",
            "**Variable:** Move lamp to 20cm, 30cm, 40cm. Allow 2 mins acclimation at each new distance.",
            "**Analysis:** Plot Rate vs Distance and Rate vs 1/Distance² (Inverse Square Law)."
        ],
        safety: {
            recognize: [
                "**Lamps:** Can get hot. Electrical equipment near water.",
                "**Glassware:** Breakage hazard.",
                "**Sodium Bicarbonate:** Low hazard, eye irritant."
            ],
            assess: [
                "**Medium Risk:** Electric shock if water spills on lamp/cables.",
                "**Low Risk:** Minor burns from hot bulb."
            ],
            minimize: [
                "**Electricity:** Keep hands dry. Check cable integrity. Keep water away from sockets.",
                "**Heat:** Turn off lamps between trials if using filament bulbs."
            ],
            prepare: [
                "**Shock:** Turn off mains power immediately if water spills.",
                "**First Aid:** Treat cuts/burns as per standard protocol."
            ]
        },
        media: {
            video: "",
            image: "",
            graph: ""
        }
    }
];
