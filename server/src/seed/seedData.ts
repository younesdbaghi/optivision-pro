import { DB } from '../config/db';
import { hashPassword, encryptSecret } from '../utils/crypto';
import { DEFAULT_ROLE_PERMISSIONS } from '../config/permissions';

const IMG_TITANIUM = '/src/assets/images/optical_frame_titanium_1794670834756.jpg';
const IMG_ACETATE = '/src/assets/images/optical_frame_acetate_1794670835039.jpg';
const IMG_TORTOISE = '/src/assets/images/eyewear_tortoise_cateye_1794674587077.jpg';
const IMG_SUN = '/src/assets/images/sunglasses_polarized_aviator_1794670835163.jpg';
const IMG_LENSES = '/src/assets/images/contact_lenses_pack_1794670836407.jpg';
const IMG_GLASS = '/src/assets/images/optical_lenses_coating_1794670836558.jpg';
const IMG_ACCESSORIES = '/src/assets/images/optical_case_accessories_1794674590654.jpg';
const IMG_WORKSHOP = '/src/assets/images/optical_workshop_edger_1794674588163.jpg';

function daysAgoIso(days: number, hour = 11): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 15, 0, 0);
  return d.toISOString();
}

function daysAheadIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export async function seedInstanceBusinessData(
  instanceId: string,
  companyName: string,
  ownerInfo?: {
    fullName: string;
    email: string;
    username: string;
    passwordPlain: string;
    phone: string;
  },
  options?: { includeFullDemo?: boolean }
) {
  const includeFullDemo = options?.includeFullDemo !== false;

  // 1. Stores
  const store1 = await DB.Stores.create({
    instanceId,
    name: `${companyName} — Siège Principal`,
    code: 'MAG-01',
    city: 'Casablanca',
    address: '48 Boulevard d’Anfa, Quartier Racine',
    phone: '+212 522 48 19 20',
    email: ownerInfo?.email || 'contact@optivision.ma',
    managerName: ownerInfo?.fullName || 'Karim Bennani',
    isMain: true,
    isActive: true,
  });

  const store2 = await DB.Stores.create({
    instanceId,
    name: `${companyName} — Succursale Agdal`,
    code: 'MAG-02',
    city: 'Rabat',
    address: '19 Avenue Fal Ould Oumeir, Agdal',
    phone: '+212 537 67 11 45',
    email: 'agdal@optivision.ma',
    managerName: 'Salma El Fassi',
    isMain: false,
    isActive: true,
  });

  // 2. Settings
  await DB.AppSettings.create({
    instanceId,
    companyName,
    address: store1.address,
    phone: store1.phone,
    email: store1.email,
    currency: 'MAD',
    taxRate: 20,
    invoicePrefix: 'FAC',
    quotePrefix: 'DEV',
    lowStockDefaultThreshold: 3,
    language: 'fr',
    paymentMethods: ['ESPECES', 'CARTE', 'VIREMENT', 'MIXTE'],
  });

  // 3. Owner + Demo Employees
  let ownerUser: any = null;
  if (ownerInfo) {
    ownerUser = await DB.Users.create({
      instanceId,
      storeIds: [store1._id, store2._id],
      defaultStoreId: store1._id,
      username: ownerInfo.username,
      email: ownerInfo.email,
      passwordHash: await hashPassword(ownerInfo.passwordPlain),
      fullName: ownerInfo.fullName,
      phone: ownerInfo.phone,
      role: 'OWNER',
      permissions: {},
      isActive: true,
      salesCount: 6,
      salesTotal: 19450,
    });
  }

  if (!includeFullDemo) {
    return { store1, store2, ownerUser };
  }

  const demoPassHash = await hashPassword('Demo1234!');
  const optician = await DB.Users.create({
    instanceId,
    storeIds: [store1._id, store2._id],
    defaultStoreId: store1._id,
    username: `opticien.${instanceId.slice(-4)}`,
    email: `salma.${instanceId.slice(-4)}@optivision.ma`,
    passwordHash: demoPassHash,
    fullName: 'Salma El Fassi',
    phone: '+212 661 24 88 10',
    role: 'OPTICIAN',
    permissions: {},
    isActive: true,
    salesCount: 5,
    salesTotal: 15800,
  });

  const seller = await DB.Users.create({
    instanceId,
    storeIds: [store1._id],
    defaultStoreId: store1._id,
    username: `vendeur.${instanceId.slice(-4)}`,
    email: `youssef.${instanceId.slice(-4)}@optivision.ma`,
    passwordHash: demoPassHash,
    fullName: 'Youssef Chraibi',
    phone: '+212 662 49 12 33',
    role: 'SALESPERSON',
    permissions: {},
    isActive: true,
    salesCount: 4,
    salesTotal: 9600,
  });

  const technician = await DB.Users.create({
    instanceId,
    storeIds: [store1._id, store2._id],
    defaultStoreId: store1._id,
    username: `atelier.${instanceId.slice(-4)}`,
    email: `mehdi.${instanceId.slice(-4)}@optivision.ma`,
    passwordHash: demoPassHash,
    fullName: 'Mehdi Tazi',
    phone: '+212 663 71 05 90',
    role: 'TECHNICIAN',
    permissions: {},
    isActive: true,
    salesCount: 1,
    salesTotal: 1200,
  });

  await DB.Users.create({
    instanceId,
    storeIds: [store1._id, store2._id],
    defaultStoreId: store1._id,
    username: `compta.${instanceId.slice(-4)}`,
    email: `nadia.${instanceId.slice(-4)}@optivision.ma`,
    passwordHash: demoPassHash,
    fullName: 'Nadia Berrada',
    phone: '+212 664 18 40 22',
    role: 'ACCOUNTANT',
    permissions: {},
    isActive: true,
    salesCount: 0,
    salesTotal: 0,
  });

  // 4. Brands
  const brandDefs = [
    { name: 'Ray-Ban', country: 'Italie', segment: 'Iconique' },
    { name: 'Silhouette', country: 'Autriche', segment: 'Luxe Titane' },
    { name: 'Tom Ford', country: 'États-Unis', segment: 'Luxe' },
    { name: 'Persol', country: 'Italie', segment: 'Artisanal' },
    { name: 'Oakley', country: 'États-Unis', segment: 'Sport' },
    { name: 'Essilor', country: 'France', segment: 'Verres Optiques' },
    { name: 'Zeiss', country: 'Allemagne', segment: 'Verres Précision' },
    { name: 'Acuvue', country: 'Irlande', segment: 'Lentilles' },
  ];
  await DB.Brands.insertMany(
    brandDefs.map((b) => ({
      instanceId,
      ...b,
      description: `Partenaire officiel ${b.name}`,
      isActive: true,
    }))
  );

  // 5. Suppliers
  const suppliers = await DB.Suppliers.insertMany([
    {
      instanceId,
      company: 'Luxottica Distribution Maghreb',
      contactName: 'Amine Lazrak',
      phone: '+212 522 98 34 10',
      whatsapp: '+212661983410',
      email: 'commandes@luxottica-dist.ma',
      address: 'Zone Industrielle Sidi Maarouf, Casablanca',
      taxId: 'ICE-00182934000012',
      paymentTerms: '45 jours fin de mois',
      balanceDue: 14500,
      notes: 'Fournisseur principal Ray-Ban, Persol, Oakley.',
    },
    {
      instanceId,
      company: 'Essilor Optique Maroc',
      contactName: 'Hajar Benjelloun',
      phone: '+212 522 35 12 80',
      whatsapp: '+212661351280',
      email: 'labo@essilor-maroc.ma',
      address: 'Parc Technologique Bouskoura',
      taxId: 'ICE-00249102000054',
      paymentTerms: '30 jours',
      balanceDue: 8200,
      notes: 'Surfaçage progressif et traitements Crizal.',
    },
    {
      instanceId,
      company: 'Safilo & Tom Ford Eyewear',
      contactName: 'Marc Delacroix',
      phone: '+212 522 77 40 19',
      whatsapp: '+212661774019',
      email: 'b2b@safilo-eyewear.com',
      address: 'Quartier Gauthier, Casablanca',
      taxId: 'ICE-00311200000088',
      paymentTerms: '30 jours',
      balanceDue: 0,
      notes: 'Collections luxe et acétate haut de gamme.',
    },
    {
      instanceId,
      company: 'Johnson & Johnson Vision Care',
      contactName: 'Kenza Alaoui',
      phone: '+212 537 56 22 14',
      whatsapp: '+212662562214',
      email: 'visioncare@jnj-pro.ma',
      address: 'Technopolis, Rabat',
      taxId: 'ICE-00490123000031',
      paymentTerms: 'Comptant / 15 jours',
      balanceDue: 3600,
      notes: 'Lentilles Acuvue Oasys et solutions stériles.',
    },
  ]);

  // 6. 54 Realistic Optical Products across all 6 categories
  const productSeeds: Array<Record<string, any>> = [
    // A. Montures Optiques (18)
    {
      name: 'Silhouette Titan Minimal Art 5515',
      sku: 'MON-SIL-5515',
      barcode: '3700123400011',
      category: 'MONTURES_OPTIQUES',
      subCategory: 'Montures sans monture',
      brand: 'Silhouette',
      model: '5515-75',
      purchasePrice: 1350,
      sellingPrice: 2890,
      quantity: 8,
      minThreshold: 3,
      color: 'Or Brossé',
      material: 'Titane',
      shape: 'Ronde',
      gender: 'Unisexe',
      size: '50-19-145',
      images: [IMG_TITANIUM],
      frameSpecs: {
        lensWidth: 50,
        lensHeight: 42,
        bridgeWidth: 19,
        templeLength: 145,
        frameType: 'Sans monture (Percée)',
        frameMaterial: 'Titane bêta',
      },
    },
    {
      name: 'Tom Ford FT5634-B Blue Block',
      sku: 'MON-TF-5634',
      barcode: '3700123400028',
      category: 'MONTURES_OPTIQUES',
      subCategory: 'Montures luxe',
      brand: 'Tom Ford',
      model: 'FT5634-B 052',
      purchasePrice: 1420,
      sellingPrice: 3150,
      quantity: 5,
      minThreshold: 2,
      color: 'Écaille Havane',
      material: 'Acétate',
      shape: 'Rectangulaire',
      gender: 'Homme',
      size: '52-18-145',
      images: [IMG_TORTOISE],
      frameSpecs: {
        lensWidth: 52,
        lensHeight: 39,
        bridgeWidth: 18,
        templeLength: 145,
        frameType: 'Cerclée',
        frameMaterial: 'Acétate italien',
      },
    },
    {
      name: 'Ray-Ban Clubmaster Optics RX5154',
      sku: 'MON-RB-5154',
      barcode: '3700123400035',
      category: 'MONTURES_OPTIQUES',
      subCategory: 'Montures demi-cerclées',
      brand: 'Ray-Ban',
      model: 'RX5154-2000',
      purchasePrice: 720,
      sellingPrice: 1590,
      quantity: 12,
      minThreshold: 4,
      color: 'Noir / Or',
      material: 'Acétate & Métal',
      shape: 'Clubmaster',
      gender: 'Unisexe',
      size: '51-21-145',
      images: [IMG_ACETATE],
      frameSpecs: {
        lensWidth: 51,
        lensHeight: 40,
        bridgeWidth: 21,
        templeLength: 145,
        frameType: 'Demi-cerclée',
        frameMaterial: 'Acétate / Acier',
      },
    },
    {
      name: 'Ray-Ban Round Metal RX3447V',
      sku: 'MON-RB-3447',
      barcode: '3700123400042',
      category: 'MONTURES_OPTIQUES',
      subCategory: 'Montures cerclées',
      brand: 'Ray-Ban',
      model: 'RX3447V-2500',
      purchasePrice: 680,
      sellingPrice: 1450,
      quantity: 2, // Low stock alert
      minThreshold: 4,
      color: 'Doré Satiné',
      material: 'Métal',
      shape: 'Ronde',
      gender: 'Femme',
      size: '50-21-145',
      images: [IMG_TITANIUM],
      frameSpecs: {
        lensWidth: 50,
        lensHeight: 46,
        bridgeWidth: 21,
        templeLength: 145,
        frameType: 'Cerclée',
        frameMaterial: 'Métal léger',
      },
    },
    {
      name: 'Persol PO3007VM Heritage',
      sku: 'MON-PER-3007',
      barcode: '3700123400059',
      category: 'MONTURES_OPTIQUES',
      subCategory: 'Montures homme',
      brand: 'Persol',
      model: 'PO3007VM-24',
      purchasePrice: 980,
      sellingPrice: 2190,
      quantity: 0, // Out of stock alert
      minThreshold: 3,
      color: 'Havane Foncé',
      material: 'Acétate',
      shape: 'Panto',
      gender: 'Homme',
      size: '50-19-145',
      images: [IMG_TORTOISE],
      frameSpecs: {
        lensWidth: 50,
        lensHeight: 43,
        bridgeWidth: 19,
        templeLength: 145,
        frameType: 'Cerclée',
        frameMaterial: 'Acétate Meflecto',
      },
    },
    {
      name: 'Oakley Airdrop OX8046 Sport',
      sku: 'MON-OAK-8046',
      barcode: '3700123400066',
      category: 'MONTURES_OPTIQUES',
      subCategory: 'Montures sport',
      brand: 'Oakley',
      model: 'OX8046-01',
      purchasePrice: 640,
      sellingPrice: 1390,
      quantity: 9,
      minThreshold: 3,
      color: 'Noir Mat',
      material: 'O-Matter',
      shape: 'Rectangulaire',
      gender: 'Homme',
      size: '53-18-143',
      images: [IMG_ACETATE],
      frameSpecs: {
        lensWidth: 53,
        lensHeight: 35,
        bridgeWidth: 18,
        templeLength: 143,
        frameType: 'Cerclée',
        frameMaterial: 'Polymère O-Matter',
      },
    },
  ];

  // Add 12 more optical frames systematically so we reach 54 realistic products
  const extraFrames = [
    ['Ray-Ban Wayfarer Ease RX4340V', 'MON-RB-4340', 'Montures unisexes', 'Ray-Ban', 690, 1490, 10, 'Noir Brillant', 'Acétate', 'Carrée', 'Unisexe', IMG_ACETATE],
    ['Silhouette Urban LITE 2925', 'MON-SIL-2925', 'Montures femme', 'Silhouette', 1180, 2550, 6, 'Champagne', 'SPX / Titane', 'Papillon', 'Femme', IMG_TITANIUM],
    ['Tom Ford FT5700-B Cat-Eye', 'MON-TF-5700', 'Montures femme', 'Tom Ford', 1490, 3290, 4, 'Bordeaux Écaille', 'Acétate', 'Œil de chat', 'Femme', IMG_TORTOISE],
    ['Ray-Ban Junior RY1555 Enfant', 'MON-RBJ-1555', 'Montures enfant', 'Ray-Ban', 410, 890, 14, 'Bleu Marine', 'Acétate', 'Rectangulaire', 'Enfant', IMG_ACETATE],
    ['Silhouette Kids Flex 1590', 'MON-SILK-1590', 'Montures enfant', 'Silhouette', 590, 1290, 2, 'Rose Poudré', 'SPX Flexible', 'Ovale', 'Enfant', IMG_TITANIUM],
    ['Persol PO3260V Classique', 'MON-PER-3260', 'Montures médicales', 'Persol', 920, 1980, 7, 'Noir', 'Acétate', 'Ovale', 'Unisexe', IMG_ACETATE],
    ['Oakley Crosslink Zero OX8076', 'MON-OAK-8076', 'Montures sport', 'Oakley', 670, 1420, 8, 'Gris Anthracite', 'O-Matter', 'Rectangulaire', 'Homme', IMG_TITANIUM],
    ['Tom Ford FT5532-B Titane', 'MON-TF-5532', 'Montures luxe', 'Tom Ford', 1650, 3650, 3, 'Ruthénium', 'Titane', 'Aviateur', 'Homme', IMG_TITANIUM],
    ['Ray-Ban Erika Optics RX7046', 'MON-RB-7046', 'Montures femme', 'Ray-Ban', 580, 1290, 11, 'Écaille Mat', 'Nylon', 'Panto', 'Femme', IMG_TORTOISE],
    ['Silhouette Dynamics Colorwave 5500', 'MON-SIL-5500', 'Montures sans monture', 'Silhouette', 1290, 2790, 5, 'Bleu Glacier', 'Titane', 'Rectangulaire', 'Unisexe', IMG_TITANIUM],
    ['Persol PO2471V Double Pont', 'MON-PER-2471', 'Montures demi-cerclées', 'Persol', 1050, 2290, 4, 'Or / Havane', 'Métal / Acétate', 'Panto', 'Homme', IMG_TITANIUM],
    ['Ray-Ban State Street RX5486', 'MON-RB-5486', 'Montures cerclées', 'Ray-Ban', 650, 1420, 1, 'Écaille Claire', 'Acétate', 'Carrée', 'Femme', IMG_TORTOISE],
  ] as const;

  extraFrames.forEach((f, idx) => {
    productSeeds.push({
      name: f[0],
      sku: f[1],
      barcode: `37001234010${idx + 10}`,
      category: 'MONTURES_OPTIQUES',
      subCategory: f[2],
      brand: f[3],
      model: f[1],
      purchasePrice: f[4],
      sellingPrice: f[5],
      quantity: f[6],
      minThreshold: 3,
      color: f[7],
      material: f[8],
      shape: f[9],
      gender: f[10],
      size: '51-19-145',
      images: [f[11]],
      frameSpecs: {
        lensWidth: 51,
        lensHeight: 41,
        bridgeWidth: 19,
        templeLength: 145,
        frameType: f[2].includes('sans') ? 'Sans monture' : f[2].includes('demi') ? 'Demi-cerclée' : 'Cerclée',
        frameMaterial: f[8],
      },
    });
  });

  // B. Lunettes de soleil (10)
  const sunDefs = [
    ['Ray-Ban Aviator Classic RB3025 Polarisée', 'SOL-RB-3025', 'Polarisées', 'Ray-Ban', 820, 1790, 14, 'Noir Mat / Bleu', 'Métal', 'Aviateur', 'Unisexe'],
    ['Ray-Ban Wayfarer RB2140 Polarisée', 'SOL-RB-2140', 'Polarisées', 'Ray-Ban', 790, 1690, 10, 'Noir / Vert G15', 'Acétate', 'Carrée', 'Unisexe'],
    ['Persol PO0714 Steve McQueen Pliable', 'SOL-PER-0714', 'Luxe', 'Persol', 1390, 2990, 4, 'Havane / Bleu', 'Acétate', 'Pilote', 'Homme'],
    ['Tom Ford Whitney FT0009', 'SOL-TF-0009', 'Femme', 'Tom Ford', 1550, 3390, 3, 'Noir / Or', 'Acétate', 'Papillon', 'Femme'],
    ['Oakley Holbrook Prizm Black', 'SOL-OAK-9102', 'Sport', 'Oakley', 740, 1590, 11, 'Noir Mat', 'O-Matter', 'Rectangulaire', 'Homme'],
    ['Oakley Radar EV Path Photochromique', 'SOL-OAK-9208', 'Photochromiques', 'Oakley', 1080, 2290, 5, 'Carbone', 'O-Matter', 'Masque Sport', 'Unisexe'],
    ['Ray-Ban Erika Velvet RB4171', 'SOL-RB-4171', 'Femme', 'Ray-Ban', 650, 1390, 9, 'Bordeaux', 'Nylon', 'Ronde', 'Femme'],
    ['Ray-Ban Junior Wayfarer RJ9052S', 'SOL-RBJ-9052', 'Enfant', 'Ray-Ban', 390, 850, 8, 'Bleu / Noir', 'Acétate', 'Carrée', 'Enfant'],
    ['Tom Ford Jameson FT0752 Polarisée', 'SOL-TF-0752', 'Luxe', 'Tom Ford', 1620, 3490, 2, 'Écaille / Brun', 'Acétate', 'Rectangulaire', 'Homme'],
    ['Persol PO3272S Photochromique', 'SOL-PER-3272', 'Photochromiques', 'Persol', 1120, 2450, 6, 'Noir', 'Acétate', 'Carrée', 'Unisexe'],
  ] as const;

  sunDefs.forEach((s, idx) => {
    productSeeds.push({
      name: s[0],
      sku: s[1],
      barcode: `37001234020${idx + 10}`,
      category: 'LUNETTES_SOLEIL',
      subCategory: s[2],
      brand: s[3],
      model: s[1],
      purchasePrice: s[4],
      sellingPrice: s[5],
      quantity: s[6],
      minThreshold: 3,
      color: s[7],
      material: s[8],
      shape: s[9],
      gender: s[10],
      size: '55-17-140',
      images: [IMG_SUN],
      frameSpecs: {
        lensWidth: 55,
        lensHeight: 45,
        bridgeWidth: 17,
        templeLength: 140,
        frameType: 'Cerclée Solaire',
        frameMaterial: s[8],
      },
    });
  });

  // C. Verres optiques (10)
  const lensDefs = [
    ['Essilor Orma 1.5 Crizal Sapphire HR', 'VER-ESS-150', 'Verres anti-reflets', 'Essilor', 290, 750, 42, '1.50', 'Crizal Sapphire HR', 'Unifocal'],
    ['Essilor Stylis 1.67 Prevencia Anti-Lumière Bleue', 'VER-ESS-167B', 'Verres anti-lumière bleue', 'Essilor', 580, 1450, 26, '1.67', 'Crizal Prevencia', 'Unifocal'],
    ['Essilor Varilux Comfort Max 1.60', 'VER-ESS-VAR16', 'Verres progressifs', 'Essilor', 1150, 2750, 18, '1.60', 'Crizal Rock', 'Progressif'],
    ['Essilor Varilux XR Series 1.67 Transitions', 'VER-ESS-XR167', 'Verres photochromiques', 'Essilor', 1850, 4200, 12, '1.67', 'Transitions Gen S + Sapphire', 'Progressif'],
    ['Zeiss ClearView 1.60 DuraVision Platinum', 'VER-ZEI-160', 'Verres amincis', 'Zeiss', 440, 1120, 30, '1.60', 'DuraVision Platinum', 'Unifocal'],
    ['Zeiss SmartLife Individual 3 1.74', 'VER-ZEI-174', 'Verres progressifs', 'Zeiss', 2100, 4800, 8, '1.74', 'DuraVision BlueGuard', 'Progressif'],
    ['Zeiss Bifocal Flat Top 1.50', 'VER-ZEI-BIF', 'Verres bifocaux', 'Zeiss', 380, 920, 15, '1.50', 'Durci + AR', 'Bifocal'],
    ['Essilor Transitions XTRActive Polarisé', 'VER-ESS-XTRA', 'Verres photochromiques', 'Essilor', 920, 2150, 10, '1.60', 'XTRActive Polarized', 'Unifocal'],
    ['Verre Solaire Correcteur Teinté Cat.3 Brun', 'VER-SOL-CAT3', 'Verres solaires correcteurs', 'Essilor', 340, 850, 22, '1.56', 'Polarisant UV400', 'Unifocal'],
    ['Essilor Eyezen Start 1.59 Polycarbonate', 'VER-ESS-EYEZ', 'Verres unifocaux', 'Essilor', 410, 980, 24, '1.59', 'Crizal Easy Pro', 'Unifocal'],
  ] as const;

  lensDefs.forEach((l, idx) => {
    productSeeds.push({
      name: l[0],
      sku: l[1],
      barcode: `37001234030${idx + 10}`,
      category: 'VERRES_OPTIQUES',
      subCategory: l[2],
      brand: l[3],
      model: l[1],
      purchasePrice: l[4],
      sellingPrice: l[5],
      quantity: l[6],
      minThreshold: 6,
      color: 'Transparent / Reflet Cyan',
      material: 'Organique',
      shape: 'Palet 70mm',
      gender: 'Unisexe',
      size: 'Ø 70mm',
      images: [IMG_GLASS],
      lensSpecs: {
        lensType: l[9],
        index: l[7],
        coating: l[8],
        sphere: '-6.00 à +4.00',
        cylinder: '0.00 à -2.50',
        addition: l[9] === 'Progressif' ? '+1.00 à +3.00' : '',
        diameter: '70mm',
      },
    });
  });

  // D. Lentilles (7)
  const contactDefs = [
    ['Acuvue Oasys 1-Day HydraLuxe (Boîte 30)', 'LEN-ACU-1D30', 'Lentilles journalières', 'Acuvue', 180, 320, 36],
    ['Acuvue Oasys Bi-mensuelles (Boîte 6)', 'LEN-ACU-BI6', 'Lentilles bimensuelles', 'Acuvue', 195, 360, 28],
    ['Acuvue Vita Mensuelles (Boîte 6)', 'LEN-ACU-MEN6', 'Lentilles mensuelles', 'Acuvue', 210, 390, 22],
    ['Acuvue Oasys for Astigmatism Toriques', 'LEN-ACU-TOR', 'Lentilles toriques', 'Acuvue', 240, 440, 2], // Low stock
    ['Acuvue Oasys Multifocal Presbytie', 'LEN-ACU-MUL', 'Lentilles multifocales', 'Acuvue', 290, 520, 11],
    ['Acuvue Define Natural Sparkle Colorées', 'LEN-ACU-COL', 'Lentilles colorées', 'Acuvue', 220, 410, 14],
    ['Solution Multifonction Optique Stérile 360ml', 'LEN-SOL-360', 'Solutions d’entretien', 'Acuvue', 55, 120, 45],
  ] as const;

  contactDefs.forEach((c, idx) => {
    productSeeds.push({
      name: c[0],
      sku: c[1],
      barcode: `37001234040${idx + 10}`,
      category: 'LENTILLES',
      subCategory: c[2],
      brand: c[3],
      model: c[1],
      purchasePrice: c[4],
      sellingPrice: c[5],
      quantity: c[6],
      minThreshold: 5,
      color: 'Stérile',
      material: 'Silicone Hydrogel',
      shape: 'BC 8.4 / DIA 14.0',
      gender: 'Unisexe',
      size: 'Standard',
      images: [IMG_LENSES],
    });
  });

  // E. Accessoires (5)
  const accDefs = [
    ['Étui Rigide Cuir Premium Magnétique', 'ACC-ETU-001', 'Étuis', 'OptiVision', 35, 110, 40],
    ['Cordon Sport Néoprène Flottant', 'ACC-COR-002', 'Cordons', 'Oakley', 28, 85, 32],
    ['Chiffon Microfibre Haute Densité (Lot)', 'ACC-CHI-003', 'Chiffons', 'Zeiss', 12, 45, 75],
    ['Spray Nettoyant Anti-Buée 60ml', 'ACC-SPR-004', 'Produits de nettoyage', 'Essilor', 25, 75, 0], // Out of stock
    ['Kit Plaquettes Silicone & Visserie Pro', 'ACC-PIE-005', 'Pièces détachées', 'OptiVision', 18, 60, 50],
  ] as const;

  accDefs.forEach((a, idx) => {
    productSeeds.push({
      name: a[0],
      sku: a[1],
      barcode: `37001234050${idx + 10}`,
      category: 'ACCESSOIRES',
      subCategory: a[2],
      brand: a[3],
      model: a[1],
      purchasePrice: a[4],
      sellingPrice: a[5],
      quantity: a[6],
      minThreshold: 8,
      color: 'Assorti',
      material: 'Premium',
      shape: 'Universel',
      gender: 'Unisexe',
      size: 'Standard',
      images: [IMG_ACCESSORIES],
    });
  });

  // F. Services (4)
  const srvDefs = [
    ['Montage & Taillage Précision Verres Progressifs', 'SRV-MON-001', 'Montage', 0, 250, 999],
    ['Réglage Thermique & Alignement Monture', 'SRV-REG-002', 'Réglage de montures', 0, 80, 999],
    ['Soudure Laser & Réparation Charnière', 'SRV-REP-003', 'Réparation', 20, 180, 999],
    ['Nettoyage Ultrasons & Remplacement Plaquettes', 'SRV-NET-004', 'Nettoyage professionnel', 0, 60, 999],
  ] as const;

  srvDefs.forEach((sv, idx) => {
    productSeeds.push({
      name: sv[0],
      sku: sv[1],
      barcode: `37001234060${idx + 10}`,
      category: 'SERVICES',
      subCategory: sv[2],
      brand: 'Atelier OptiVision',
      model: sv[1],
      purchasePrice: sv[3],
      sellingPrice: sv[4],
      quantity: sv[5],
      minThreshold: 0,
      color: 'Service',
      material: 'Atelier',
      shape: 'Prestation',
      gender: 'Unisexe',
      size: 'Forfait',
      images: [IMG_WORKSHOP],
    });
  });

  const products = await DB.Products.insertMany(
    productSeeds.map((p, idx) => ({
      instanceId,
      storeId: idx % 5 === 4 ? store2._id : store1._id,
      supplierId: suppliers[idx % suppliers.length]._id,
      supplierName: suppliers[idx % suppliers.length].company,
      description: `${p.name} — Référence optique sélectionnée pour sa qualité et fiabilité.`,
      margin: Number(p.sellingPrice) - Number(p.purchasePrice),
      status: 'ACTIF',
      editHistory: [
        {
          date: daysAgoIso(20),
          actor: ownerInfo?.fullName || 'Système',
          note: 'Création initiale du catalogue',
        },
      ],
      ...p,
    }))
  );

  // 7. 22 Realistic Clients
  const clientPairs = [
    ['Yassine', 'Bennani', '+212661112233', 'yassine.bennani@mail.ma', 'Homme', 4650],
    ['Kenza', 'Tazi', '+212661223344', 'kenza.tazi@mail.ma', 'Femme', 3890],
    ['Omar', 'El Idrissi', '+212661334455', 'omar.idrissi@mail.ma', 'Homme', 6240],
    ['Sofia', 'Berrada', '+212661445566', 'sofia.berrada@mail.ma', 'Femme', 2190],
    ['Rachid', 'Chraibi', '+212661556677', 'rachid.chraibi@mail.ma', 'Homme', 5400],
    ['Imane', 'Alaoui', '+212661667788', 'imane.alaoui@mail.ma', 'Femme', 3150],
    ['Mehdi', 'Benjelloun', '+212661778899', 'mehdi.b@mail.ma', 'Homme', 1790],
    ['Leila', 'Fassi Fihri', '+212661889900', 'leila.ff@mail.ma', 'Femme', 4980],
    ['Tariq', 'Kettani', '+212662112233', 'tariq.k@mail.ma', 'Homme', 2890],
    ['Nawal', 'Sefrioui', '+212662223344', 'nawal.s@mail.ma', 'Femme', 1450],
    ['Hamza', 'Lahlou', '+212662334455', 'hamza.l@mail.ma', 'Homme', 3490],
    ['Zineb', 'Benslimane', '+212662445566', 'zineb.b@mail.ma', 'Femme', 2650],
    ['Karim', 'Filali', '+212662556677', 'karim.f@mail.ma', 'Homme', 1290],
    ['Amina', 'Ouazzani', '+212662667788', 'amina.o@mail.ma', 'Femme', 4120],
    ['Driss', 'Sqalli', '+212662778899', 'driss.s@mail.ma', 'Homme', 1980],
    ['Houda', 'Mekouar', '+212662889900', 'houda.m@mail.ma', 'Femme', 3290],
    ['Anas', 'Guessous', '+212663112233', 'anas.g@mail.ma', 'Homme', 980],
    ['Meryem', 'Zemmouri', '+212663223344', 'meryem.z@mail.ma', 'Femme', 2550],
    ['Samir', 'Bouabid', '+212663334455', 'samir.b@mail.ma', 'Homme', 1590],
    ['Ghita', 'Kabbaj', '+212663445566', 'ghita.k@mail.ma', 'Femme', 3760],
    ['Nabil', 'El Alami', '+212663556677', 'nabil.a@mail.ma', 'Homme', 890],
    ['Rania', 'Benkirane', '+212663667788', 'rania.b@mail.ma', 'Femme', 2100],
  ] as const;

  const clients = await DB.Clients.insertMany(
    clientPairs.map((c, idx) => ({
      instanceId,
      storeId: idx % 4 === 3 ? store2._id : store1._id,
      firstName: c[0],
      lastName: c[1],
      phone: c[2],
      whatsapp: c[2],
      email: c[3],
      address: `${12 + idx * 3} Avenue Hassan II, Casablanca`,
      birthDate: `19${75 + (idx % 25)}-0${(idx % 9) + 1}-15`,
      gender: c[4],
      notes: idx % 3 === 0 ? 'Client fidèle porteur de verres progressifs.' : 'Préfère montures légères en titane.',
      totalSpent: c[5],
      lastVisitAt: daysAgoIso(idx % 12),
      consentMarketing: idx % 2 === 0,
      consentHealthData: true,
      interactions: [
        {
          date: daysAgoIso(idx % 10),
          type: 'Visite en boutique',
          summary: 'Essayage et prise de mesures pupillaires',
        },
      ],
    }))
  );

  // 8. 12 Prescriptions
  const prescriptions = await DB.Prescriptions.insertMany(
    clients.slice(0, 12).map((cl, idx) => ({
      instanceId,
      storeId: cl.storeId,
      clientId: cl._id,
      clientName: `${cl.firstName} ${cl.lastName}`,
      prescriptionDate: daysAgoIso(idx * 4 + 2).slice(0, 10),
      validityDate: daysAheadIso(365 - idx * 10),
      od: {
        sphere: idx % 2 === 0 ? '-1.75' : '+1.25',
        cylinder: idx % 3 === 0 ? '-0.75' : '-0.25',
        axis: `${(idx * 15 + 10) % 180}°`,
        addition: idx % 3 === 0 ? '+2.00' : '',
        pupillaryDistance: '31.5 mm',
        mountingHeight: '19 mm',
      },
      og: {
        sphere: idx % 2 === 0 ? '-2.00' : '+1.00',
        cylinder: idx % 3 === 0 ? '-0.50' : '0.00',
        axis: `${(idx * 20 + 5) % 180}°`,
        addition: idx % 3 === 0 ? '+2.00' : '',
        pupillaryDistance: '31.0 mm',
        mountingHeight: '19 mm',
      },
      correctionType: idx % 3 === 0 ? 'Progressifs' : 'Unifocaux',
      recommendedLensType:
        idx % 3 === 0
          ? 'Essilor Varilux Comfort Max 1.60 + Anti-Reflets'
          : 'Essilor Stylis 1.67 Anti-Lumière Bleue',
      notes: 'Ordonnance ophtalmologique vérifiée. Tolérance confirmée.',
      createdBy: optician.fullName,
    }))
  );

  // 9. 16 Sales spread across recent days/months (calculates real charts & KPIs!)
  const salesToCreate: any[] = [];
  const invoicesToCreate: any[] = [];
  const staffPool = [ownerUser || optician, optician, seller];
  const paymentMethods = ['CARTE', 'ESPECES', 'VIREMENT', 'MIXTE'];

  for (let i = 0; i < 16; i++) {
    const p1 = products[i % 15];
    const p2 = products[28 + (i % 10)];
    const cl = clients[i % clients.length];
    const emp = staffPool[i % staffPool.length];
    const daysBack = i < 3 ? 0 : i < 7 ? i - 1 : i * 3;
    const saleIso = daysAgoIso(daysBack, 10 + (i % 8));
    const subtotal = p1.sellingPrice + (i % 2 === 0 ? p2.sellingPrice : 0);
    const discountAmount = i % 4 === 0 ? Math.round(subtotal * 0.05) : 0;
    const total = subtotal - discountAmount;
    const taxAmount = Math.round((total * 20) / 120);
    const isPartial = i === 1 || i === 5;
    const paidAmount = isPartial ? Math.round(total * 0.6) : total;
    const remainingAmount = total - paidAmount;
    const method = paymentMethods[i % paymentMethods.length];
    const saleNum = `VTE-2026-${String(1001 + i)}`;

    const items = [
      {
        productId: p1._id,
        name: p1.name,
        sku: p1.sku,
        category: p1.category,
        brand: p1.brand,
        quantity: 1,
        unitPrice: p1.sellingPrice,
        purchasePrice: p1.purchasePrice,
        lineTotal: p1.sellingPrice,
      },
    ];
    if (i % 2 === 0) {
      items.push({
        productId: p2._id,
        name: p2.name,
        sku: p2.sku,
        category: p2.category,
        brand: p2.brand,
        quantity: 1,
        unitPrice: p2.sellingPrice,
        purchasePrice: p2.purchasePrice,
        lineTotal: p2.sellingPrice,
      });
    }

    salesToCreate.push({
      instanceId,
      storeId: cl.storeId,
      saleNumber: saleNum,
      clientId: cl._id,
      clientName: `${cl.firstName} ${cl.lastName}`,
      clientPhone: cl.phone,
      items,
      subtotal,
      discountType: 'FIXED',
      discountValue: discountAmount,
      discountAmount,
      taxRate: 20,
      taxAmount,
      total,
      paidAmount,
      remainingAmount,
      payments: [{ method, amount: paidAmount, date: saleIso }],
      paymentMethod: method,
      status: isPartial ? 'PARTIELLE' : 'PAYEE',
      employeeId: emp._id,
      employeeName: emp.fullName,
      notes: isPartial ? 'Acompte versé à la commande, solde à la livraison.' : '',
      saleDate: saleIso,
    });

    invoicesToCreate.push({
      instanceId,
      storeId: cl.storeId,
      number: `FAC-2026-${String(1001 + i)}`,
      docType: 'FACTURE',
      saleId: saleNum,
      clientId: cl._id,
      clientName: `${cl.firstName} ${cl.lastName}`,
      clientPhone: cl.phone,
      items,
      subtotal,
      taxAmount,
      total,
      paidAmount,
      status: isPartial ? 'PARTIELLE' : 'PAYEE',
      issueDate: saleIso.slice(0, 10),
      dueDate: daysAheadIso(15),
      notes: 'Document généré suite à vente magasin.',
    });
  }

  // Add 2 quotes + 1 unpaid invoice
  invoicesToCreate.push(
    {
      instanceId,
      storeId: store1._id,
      number: 'DEV-2026-041',
      docType: 'DEVIS',
      clientId: clients[18]._id,
      clientName: `${clients[18].firstName} ${clients[18].lastName}`,
      clientPhone: clients[18].phone,
      items: [
        {
          productId: products[1]._id,
          name: products[1].name,
          quantity: 1,
          unitPrice: products[1].sellingPrice,
          lineTotal: products[1].sellingPrice,
        },
        {
          productId: products[30]._id,
          name: products[30].name,
          quantity: 2,
          unitPrice: products[30].sellingPrice,
          lineTotal: products[30].sellingPrice * 2,
        },
      ],
      subtotal: products[1].sellingPrice + products[30].sellingPrice * 2,
      taxAmount: 980,
      total: products[1].sellingPrice + products[30].sellingPrice * 2,
      paidAmount: 0,
      status: 'BROUILLON',
      issueDate: daysAgoIso(1).slice(0, 10),
      dueDate: daysAheadIso(30),
      notes: 'Devis mutuelle — valable 30 jours.',
    },
    {
      instanceId,
      storeId: store1._id,
      number: 'FAC-2026-0999',
      docType: 'FACTURE',
      clientId: clients[19]._id,
      clientName: `${clients[19].firstName} ${clients[19].lastName}`,
      clientPhone: clients[19].phone,
      items: [
        {
          productId: products[2]._id,
          name: products[2].name,
          quantity: 1,
          unitPrice: products[2].sellingPrice,
          lineTotal: products[2].sellingPrice,
        },
      ],
      subtotal: products[2].sellingPrice,
      taxAmount: 265,
      total: products[2].sellingPrice,
      paidAmount: 0,
      status: 'IMPAYEE',
      issueDate: daysAgoIso(8).slice(0, 10),
      dueDate: daysAgoIso(1).slice(0, 10),
      notes: 'Facture en attente de règlement virement.',
    }
  );

  await DB.Sales.insertMany(salesToCreate);
  await DB.Invoices.insertMany(invoicesToCreate);

  // 10. 10 Optical Orders
  const orderStatuses = [
    'NOUVELLE',
    'ACOMPTE_RECU',
    'COMMANDE_FOURNISSEUR',
    'EN_FABRICATION',
    'EN_MONTAGE',
    'PRETE',
    'CLIENT_INFORME',
    'LIVREE',
    'EN_MONTAGE',
    'PRETE',
  ] as const;

  await DB.Orders.insertMany(
    orderStatuses.map((status, idx) => {
      const cl = clients[idx];
      const frame = products[idx % 12];
      const lens = products[28 + (idx % 8)];
      const totalPrice = frame.sellingPrice + lens.sellingPrice * 2;
      const deposit = Math.round(totalPrice * 0.45);
      return {
        instanceId,
        storeId: cl.storeId,
        orderNumber: `CMD-2026-${String(501 + idx)}`,
        clientId: cl._id,
        clientName: `${cl.firstName} ${cl.lastName}`,
        clientPhone: cl.phone,
        prescriptionId: prescriptions[idx]?._id || '',
        frameName: frame.name,
        lensesDescription: `2x ${lens.name}`,
        items: [
          { name: frame.name, quantity: 1, price: frame.sellingPrice },
          { name: lens.name, quantity: 2, price: lens.sellingPrice },
        ],
        totalPrice,
        deposit,
        remainingAmount: status === 'LIVREE' ? 0 : totalPrice - deposit,
        status,
        orderDate: daysAgoIso(10 - idx).slice(0, 10),
        estimatedDate: daysAheadIso(idx % 5),
        deliveryDate: status === 'LIVREE' ? daysAgoIso(1).slice(0, 10) : '',
        employeeId: optician._id,
        employeeName: optician.fullName,
        notes: 'Centrage vérifié sur pupillomètre digital.',
        timeline: [
          { status: 'NOUVELLE', date: daysAgoIso(10 - idx), actor: optician.fullName },
          ...(status !== 'NOUVELLE'
            ? [{ status, date: daysAgoIso(Math.max(0, 5 - idx)), actor: technician.fullName }]
            : []),
        ],
      };
    })
  );

  // 11. 8 Workshop Repairs
  const repairDefs = [
    ['RECU', 'Soudure', 'Branche droite dessoudée suite à choc'],
    ['A_DIAGNOSTIQUER', 'Remplacement de verres', 'Rayures profondes sur verre gauche'],
    ['EN_COURS', 'Montage de verres', 'Montage verres progressifs sur monture client'],
    ['ATTENTE_PIECE', 'Remplacement de branches', 'Attente charnière flex Silhouette d’origine'],
    ['TERMINE', 'Réglage', 'Rééquilibrage complet et changement plaquettes'],
    ['LIVRE', 'Nettoyage', 'Nettoyage ultrasons + polissage acétate'],
    ['EN_COURS', 'Ajustement', 'Ajustement courbure branches derrière oreilles'],
    ['TERMINE', 'Réparation', 'Remplacement vis charnière + frein filet'],
  ] as const;

  await DB.Repairs.insertMany(
    repairDefs.map((r, idx) => {
      const cl = clients[idx + 5];
      return {
        instanceId,
        storeId: store1._id,
        repairNumber: `ATL-2026-${String(201 + idx)}`,
        clientId: cl._id,
        clientName: `${cl.firstName} ${cl.lastName}`,
        clientPhone: cl.phone,
        productName: products[idx % 12].name,
        workType: r[1],
        issueDescription: r[2],
        beforePhotos: [],
        afterPhotos: [],
        cost: idx === 4 || idx === 5 ? 80 : 220,
        technicianName: technician.fullName,
        receivedDate: daysAgoIso(6 - (idx % 5)).slice(0, 10),
        estimatedDate: daysAheadIso(2),
        completedDate: r[0] === 'TERMINE' || r[0] === 'LIVRE' ? daysAgoIso(0).slice(0, 10) : '',
        status: r[0],
        notes: 'Intervention atelier enregistrée.',
      };
    })
  );

  // 12. 8 Appointments
  const todayStr = new Date().toISOString().slice(0, 10);
  const aptDefs = [
    [todayStr, '09:30', 'Essayage', 'CONFIRME'],
    [todayStr, '11:00', 'Retrait de lunettes', 'CONFIRME'],
    [todayStr, '14:30', 'Examen visuel', 'PLANIFIE'],
    [todayStr, '16:15', 'Réglage', 'PLANIFIE'],
    [daysAheadIso(1), '10:00', 'Essayage', 'CONFIRME'],
    [daysAheadIso(1), '15:00', 'Consultation commerciale', 'PLANIFIE'],
    [daysAheadIso(2), '11:30', 'Réparation', 'PLANIFIE'],
    [daysAheadIso(3), '17:00', 'Retrait de lunettes', 'PLANIFIE'],
  ] as const;

  await DB.Appointments.insertMany(
    aptDefs.map((a, idx) => {
      const cl = clients[idx];
      return {
        instanceId,
        storeId: store1._id,
        clientId: cl._id,
        clientName: `${cl.firstName} ${cl.lastName}`,
        phone: cl.phone,
        date: a[0],
        time: a[1],
        durationMinutes: 30,
        type: a[2],
        employeeName: optician.fullName,
        status: a[3],
        notes: 'Rendez-vous confirmé par téléphone.',
      };
    })
  );

  // 13. Purchases, Expenses, CashSession, Promotions, StockMovements, Notifications
  await DB.Purchases.insertMany([
    {
      instanceId,
      storeId: store1._id,
      poNumber: 'ACH-2026-081',
      supplierId: suppliers[0]._id,
      supplierName: suppliers[0].company,
      items: [
        { productId: products[2]._id, productName: products[2].name, quantity: 6, unitCost: 720, total: 4320 },
        { productId: products[18]._id, productName: products[18].name, quantity: 8, unitCost: 820, total: 6560 },
      ],
      totalAmount: 10880,
      paidAmount: 5000,
      status: 'RECEPTIONNE',
      orderDate: daysAgoIso(14).slice(0, 10),
      receivedDate: daysAgoIso(9).slice(0, 10),
      notes: 'Réception conforme au bon de livraison.',
    },
    {
      instanceId,
      storeId: store1._id,
      poNumber: 'ACH-2026-082',
      supplierId: suppliers[1]._id,
      supplierName: suppliers[1].company,
      items: [
        { productId: products[30]._id, productName: products[30].name, quantity: 10, unitCost: 1150, total: 11500 },
      ],
      totalAmount: 11500,
      paidAmount: 0,
      status: 'COMMANDE',
      orderDate: daysAgoIso(2).slice(0, 10),
      notes: 'En attente de livraison labo Essilor.',
    },
  ]);

  await DB.Expenses.insertMany([
    { instanceId, storeId: store1._id, category: 'Loyer', label: 'Loyer boutique Anfa — Novembre', amount: 14500, date: daysAgoIso(12).slice(0, 10), paymentMethod: 'VIREMENT' },
    { instanceId, storeId: store2._id, category: 'Loyer', label: 'Loyer succursale Agdal — Novembre', amount: 9800, date: daysAgoIso(12).slice(0, 10), paymentMethod: 'VIREMENT' },
    { instanceId, storeId: store1._id, category: 'Énergie & Télécom', label: 'Électricité & Fibre Optique', amount: 1420, date: daysAgoIso(8).slice(0, 10), paymentMethod: 'PRELEVEMENT' },
    { instanceId, storeId: store1._id, category: 'Marketing', label: 'Campagne locale rentrée optique', amount: 2400, date: daysAgoIso(5).slice(0, 10), paymentMethod: 'CARTE' },
    { instanceId, storeId: store1._id, category: 'Atelier', label: 'Consommables meuleuse & consommables', amount: 890, date: daysAgoIso(3).slice(0, 10), paymentMethod: 'ESPECES' },
    { instanceId, storeId: store1._id, category: 'Entretien', label: 'Maintenance vitrine et nettoyage', amount: 650, date: daysAgoIso(1).slice(0, 10), paymentMethod: 'ESPECES' },
  ]);

  await DB.CashSessions.create({
    instanceId,
    storeId: store1._id,
    openedAt: daysAgoIso(0, 9),
    openedBy: ownerInfo?.fullName || optician.fullName,
    openingBalance: 2500,
    expectedBalance: 6840,
    status: 'OUVERTE',
    transactions: [
      { type: 'ENTREE', label: 'Vente VTE-2026-1001 (Espèces)', amount: 2890, date: daysAgoIso(0, 10), actor: optician.fullName },
      { type: 'ENTREE', label: 'Acompte commande CMD-2026-508', amount: 1800, date: daysAgoIso(0, 11), actor: seller.fullName },
      { type: 'SORTIE', label: 'Petite caisse fournitures atelier', amount: 350, date: daysAgoIso(0, 12), actor: technician.fullName },
    ],
  });

  await DB.Promotions.insertMany([
    {
      instanceId,
      name: 'Offre 2ème Paire Solaire -30%',
      code: 'SOLAIRE30',
      discountType: 'PERCENT',
      discountValue: 30,
      category: 'LUNETTES_SOLEIL',
      startDate: daysAgoIso(15).slice(0, 10),
      endDate: daysAheadIso(45),
      isActive: true,
    },
    {
      instanceId,
      name: 'Pack Anti-Lumière Bleue',
      code: 'BLUE200',
      discountType: 'FIXED',
      discountValue: 200,
      category: 'VERRES_OPTIQUES',
      startDate: daysAgoIso(5).slice(0, 10),
      endDate: daysAheadIso(60),
      isActive: true,
    },
  ]);

  await DB.StockMovements.insertMany([
    {
      instanceId,
      storeId: store1._id,
      productId: products[2]._id,
      productName: products[2].name,
      sku: products[2].sku,
      type: 'ACHAT',
      quantityDelta: 6,
      previousQty: 6,
      newQty: 12,
      reason: 'Réception commande fournisseur ACH-2026-081',
      performedBy: ownerInfo?.fullName || optician.fullName,
    },
    {
      instanceId,
      storeId: store1._id,
      productId: products[3]._id,
      productName: products[3].name,
      sku: products[3].sku,
      type: 'VENTE',
      quantityDelta: -1,
      previousQty: 3,
      newQty: 2,
      reason: 'Vente comptoir POS',
      performedBy: seller.fullName,
    },
    {
      instanceId,
      storeId: store1._id,
      targetStoreId: store2._id,
      productId: products[0]._id,
      productName: products[0].name,
      sku: products[0].sku,
      type: 'TRANSFERT',
      quantityDelta: -2,
      previousQty: 10,
      newQty: 8,
      reason: 'Transfert vers Succursale Agdal',
      performedBy: ownerInfo?.fullName || optician.fullName,
    },
  ]);

  await DB.Notifications.insertMany([
    {
      instanceId,
      storeId: store1._id,
      category: 'STOCK',
      title: 'Rupture de stock critique',
      message: 'Persol PO3007VM Heritage et Spray Nettoyant Anti-Buée sont à 0 unité.',
      severity: 'CRITICAL',
      isRead: false,
      link: '/inventory',
    },
    {
      instanceId,
      storeId: store1._id,
      category: 'STOCK',
      title: 'Seuil minimum atteint (4 produits)',
      message: 'Ray-Ban Round Metal RX3447V et Acuvue Toriques passent sous le seuil.',
      severity: 'WARNING',
      isRead: false,
      link: '/inventory',
    },
    {
      instanceId,
      storeId: store1._id,
      category: 'COMMANDE',
      title: 'Commandes prêtes pour remise client',
      message: '2 commandes (CMD-2026-506, CMD-2026-510) sont prêtes à être notifiées via WhatsApp.',
      severity: 'INFO',
      isRead: false,
      link: '/orders',
    },
    {
      instanceId,
      storeId: store1._id,
      category: 'RDV',
      title: '4 rendez-vous programmés aujourd’hui',
      message: 'Prochain essayage prévu à 09:30 avec Yassine Bennani.',
      severity: 'INFO',
      isRead: false,
      link: '/appointments',
    },
    {
      instanceId,
      storeId: store1._id,
      category: 'FACTURE',
      title: 'Facture impayée échue',
      message: 'La facture FAC-2026-0999 (1 590 MAD) a dépassé son échéance.',
      severity: 'WARNING',
      isRead: false,
      link: '/invoices',
    },
  ]);

  return { store1, store2, ownerUser };
}

export async function ensureSeeded() {
  const existingUsers = await DB.Users.countDocuments();
  if (existingUsers > 0) return;

  console.log('[Seed] Initializing OPTIVISION PRO demo & SuperAdmin environment...');

  // 1. Create Main Official Demo Instance
  const flagshipInstance = await DB.Instances.create({
    code: 'INST-FLAGSHIP-01',
    companyName: 'OptiVision Flagship — Casablanca & Rabat',
    contactName: 'Karim Bennani',
    phone: '+212 522 48 19 20',
    whatsapp: '+212661481920',
    email: 'direction@optivision.ma',
    city: 'Casablanca',
    address: '48 Boulevard d’Anfa, Quartier Racine',
    mode: 'OFFICIAL',
    status: 'ACTIVE',
    expiresAt: null,
    unlockedAt: new Date().toISOString(),
    ownerLogin: 'direction@optivision.ma',
    encryptedOwnerPassword: encryptSecret('Opti2026!'),
    notes: 'Instance officielle de démonstration complète multi-magasins.',
    hasDemoData: true,
  });

  // 2. Create SuperAdmin (admin / admin) attached to flagshipInstance by default
  const superAdmin = await DB.Users.create({
    instanceId: flagshipInstance._id,
    storeIds: [],
    defaultStoreId: '',
    username: 'admin',
    email: 'admin@optivision.pro',
    passwordHash: await hashPassword('admin'),
    fullName: 'Super Administrateur',
    phone: '+212 600 00 00 00',
    role: 'SUPER_ADMIN',
    permissions: Object.fromEntries(
      DEFAULT_ROLE_PERMISSIONS.SUPER_ADMIN.map((m) => [m, true])
    ),
    isActive: true,
    salesCount: 0,
    salesTotal: 0,
  });

  // 3. Seed Flagship Instance Business Data + Owner
  const { ownerUser } = await seedInstanceBusinessData(
    flagshipInstance._id,
    'OptiVision Flagship',
    {
      fullName: 'Karim Bennani',
      email: 'direction@optivision.ma',
      username: 'direction',
      passwordPlain: 'Opti2026!',
      phone: '+212 661 48 19 20',
    },
    { includeFullDemo: true }
  );

  if (ownerUser) {
    await DB.Instances.findByIdAndUpdate(flagshipInstance._id, {
      $set: { ownerUserId: ownerUser._id },
    });
  }

  // 4. Create a realistic Client Test Instance ready for SuperAdmin inspection
  const testExpiry = new Date();
  testExpiry.setDate(testExpiry.getDate() + 14);
  const testInstance = await DB.Instances.create({
    code: 'INST-TEST-02',
    companyName: 'Optique Lumière — Marrakech',
    contactName: 'Hicham El Amrani',
    phone: '+212 524 43 88 10',
    whatsapp: '+212661438810',
    email: 'lumiere@optique.ma',
    city: 'Marrakech',
    address: 'Avenue Mohammed V, Guéliz',
    mode: 'TEST',
    status: 'ACTIVE',
    expiresAt: testExpiry.toISOString(),
    unlockedAt: null,
    ownerLogin: 'lumiere@optique.ma',
    encryptedOwnerPassword: encryptSecret('LumiereTest26!'),
    notes: 'Espace de test prospect 14 jours — prêt à débloquer vers Officiel.',
    hasDemoData: true,
  });

  const testSeed = await seedInstanceBusinessData(
    testInstance._id,
    'Optique Lumière',
    {
      fullName: 'Hicham El Amrani',
      email: 'lumiere@optique.ma',
      username: 'lumiere',
      passwordPlain: 'LumiereTest26!',
      phone: '+212 661 43 88 10',
    },
    { includeFullDemo: true }
  );

  if (testSeed.ownerUser) {
    await DB.Instances.findByIdAndUpdate(testInstance._id, {
      $set: { ownerUserId: testSeed.ownerUser._id },
    });
  }

  // 5. Initial Audit Logs
  await DB.AuditLogs.insertMany([
    {
      instanceId: 'GLOBAL',
      instanceName: 'Plateforme OPTIVISION PRO',
      actorId: superAdmin._id,
      actorName: 'Super Administrateur',
      actorRole: 'SUPER_ADMIN',
      action: 'SYSTEM_BOOTSTRAP',
      resource: 'INSTANCE',
      resourceId: flagshipInstance._id,
      status: 'SUCCESS',
      ipAddress: '127.0.0.1',
      details: 'Initialisation de la plateforme et des données de démonstration.',
    },
    {
      instanceId: testInstance._id,
      instanceName: testInstance.companyName,
      actorId: superAdmin._id,
      actorName: 'Super Administrateur',
      actorRole: 'SUPER_ADMIN',
      action: 'INSTANCE_CREATED',
      resource: 'INSTANCE',
      resourceId: testInstance._id,
      status: 'SUCCESS',
      ipAddress: '127.0.0.1',
      details: `Création de l'espace de test ${testInstance.companyName} (expiration 14 jours).`,
    },
  ]);

  console.log('[Seed] Done! SuperAdmin: admin / admin');
}
