import fs from 'fs';
import path from 'path';
import { initializeApp } from 'firebase/app';
import { getFirestore, writeBatch, doc } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyBBUQ9XKciA5yEkHBJ3qHEXCs6ojS53DKM",
  authDomain: "soft2-4498b.firebaseapp.com",
  projectId: "soft2-4498b",
  storageBucket: "soft2-4498b.firebasestorage.app",
  messagingSenderId: "188112444686",
  appId: "1:188112444686:web:ca7a7374cdb4c2e4c28b5f",
  measurementId: "G-MFKH8Z3J03"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const filePath = '../LPP120526..md';
const content = fs.readFileSync(filePath, 'utf-8');
const lines = content.split('\n');

const parsedItems = [];
let currentCategory = 'Vegetales';

function cleanName(name) {
  return name
    .replace(/^##\s*/, '')
    .replace(/-\s*\$?$/, '')
    .replace(/\s*-\s*$/, '')
    .trim();
}

console.log('Comenzando parseo del archivo...');

for (let line of lines) {
  line = line.trim();
  if (!line) continue;
  
  // Skip headers and meta info
  if (line.startsWith('## Teléfonos') || line.startsWith('## Whatsapp') || line.startsWith('## Correo') || 
      line.startsWith('Fecha de') || line.startsWith('Horario de') || line.startsWith('## Hortalizagranor') || 
      line.includes('INGRESA A NUESTRAS') || line.includes('Domingo:') || line.includes('Tuesday,') || 
      line.includes('Precios sujetos') || line.includes('DISTRIBUIDORA DE') || line.includes('LISTA DE PRECIOS') || 
      line.includes('554-1346') || line.includes('(686)')) {
    continue;
  }
  if (line.includes('FRUTAS Y VERDURAS') && line.includes('ABARROTES')) {
    continue;
  }

  // Split by 4 or more spaces
  const parts = line.split(/\s{4,}/).map(p => p.trim()).filter(p => p);
  
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    
    // Check for section headers
    if (part.includes('ABARROTES')) {
      currentCategory = 'Abarrotes';
      continue;
    }
    if (part.includes('SECOS')) {
      currentCategory = 'Abarrotes';
      continue;
    }
    if (part.includes('ESPECIALIDADES')) {
      currentCategory = 'Vegetales'; // Herbs
      continue;
    }

    if (part === 'SECOS CAJAKG/PZ' || part === 'ESPECIALIDADESKG PZ' || part === '!POR TEMPORADA!CJKG/PZ') {
      continue;
    }

    // Check if next part is a unit price
    let nextPartIsUnitPrice = false;
    let unitPriceVal = null;
    
    if (i + 1 < parts.length) {
      const next = parts[i + 1];
      if (/^\d+\$?$/.test(next) || next === '-$') {
        nextPartIsUnitPrice = true;
        if (next !== '-$') {
          unitPriceVal = parseFloat(next.replace('$', ''));
        }
        parts.splice(i + 1, 1); // Consume next
      }
    }

    let name = '';
    let weight = null;
    let packagePrice = null;
    let unitPrice = unitPriceVal;

    // Check PEPINO PERSA$140
    if (part.includes('PEPINO PERSA$140')) {
      name = 'PEPINO PERSA';
      packagePrice = 140;
      unitPrice = 140;
    } else {
      // General parsing
      const matchDecimal = part.match(/^(.*?)([\d,]+)(\.\d+)?\s*\$?$/);
      if (matchDecimal) {
        const namePartRaw = matchDecimal[1].trim();
        const wholeDigitsStr = matchDecimal[2].replace(/,/g, '');
        const decimalPart = matchDecimal[3] || '';
        
        if (decimalPart) {
          const fullPriceOrConcat = parseFloat(wholeDigitsStr + decimalPart);
          
          if (unitPrice !== null) {
            // We have a unit price! Try suffixes to isolate weight and price
            let bestW = null;
            let bestP = null;
            let bestName = null;
            let minErr = Infinity;
            
            for (let len = 3; len <= wholeDigitsStr.length; len++) {
              const suf = wholeDigitsStr.substring(wholeDigitsStr.length - len);
              const pref = wholeDigitsStr.substring(0, wholeDigitsStr.length - len);
              
              for (let k = 1; k < suf.length; k++) {
                const wVal = parseFloat(suf.substring(0, k));
                const pVal = parseFloat(suf.substring(k) + decimalPart);
                
                if (wVal > 0 && pVal > 0) {
                  const err = Math.abs(wVal * unitPrice - pVal) / pVal;
                  if (err < minErr) {
                    minErr = err;
                    bestW = wVal;
                    bestP = pVal;
                    bestName = cleanName(namePartRaw + ' ' + pref);
                  }
                }
              }
            }
            
            if (minErr < 0.2) {
              name = bestName;
              weight = bestW;
              packagePrice = bestP;
            } else {
              name = cleanName(namePartRaw);
              packagePrice = fullPriceOrConcat;
            }
          } else {
            name = cleanName(namePartRaw);
            packagePrice = fullPriceOrConcat;
          }
        } else {
          // Check if we can split three-ways
          let threeWaySuccess = false;
          if (wholeDigitsStr.length >= 5) {
            for (let iIdx = 1; iIdx < wholeDigitsStr.length - 2; iIdx++) {
              for (let jIdx = iIdx + 1; jIdx < wholeDigitsStr.length; jIdx++) {
                const wStr = wholeDigitsStr.substring(0, iIdx);
                const pStr = wholeDigitsStr.substring(iIdx, jIdx);
                const uStr = wholeDigitsStr.substring(jIdx);
                
                const wVal = parseFloat(wStr);
                const pVal = parseFloat(pStr);
                const uVal = parseFloat(uStr);
                
                if (wVal > 0 && pVal > 0 && uVal > 0) {
                  const err = Math.abs(wVal * uVal - pVal) / pVal;
                  if (err < 0.05) {
                    name = cleanName(namePartRaw);
                    weight = wVal;
                    packagePrice = pVal;
                    unitPrice = uVal;
                    threeWaySuccess = true;
                    break;
                  }
                }
              }
              if (threeWaySuccess) break;
            }
          }
          
          if (!threeWaySuccess) {
            const val = parseFloat(wholeDigitsStr);
            name = cleanName(namePartRaw);
            packagePrice = val;
          }
        }
      } else {
        name = cleanName(part);
      }
    }

    if (name) {
      // If name has trailing digits and price is 0 (due to empty price in original), extract as weight
      const emptyPrice = (packagePrice === 0 || packagePrice === null) && (unitPrice === 0 || unitPrice === null);
      if (emptyPrice) {
        const weightMatch = name.match(/^(.*?)\s*(\d+)$/);
        if (weightMatch) {
          name = cleanName(weightMatch[1]);
          weight = parseFloat(weightMatch[2]);
        }
      }

      // Determine correct group
      let group = currentCategory;
      if (name.includes('QUESO')) {
        group = 'Lacteos';
      } else if (name.includes('HUEVO')) {
        group = 'Proteinas';
      }

      // Determine correct unit
      let unidad = 'kg';
      const upperName = name.toUpperCase();
      if (upperName.includes('SERVILLETA') || upperName.includes('C/') || upperName.includes('GALON') || upperName.includes('PZ')) {
        unidad = 'pz';
      } else if (upperName.includes('LT') || upperName.includes('GALON')) {
        unidad = 'lt';
      } else if (upperName.includes('ML')) {
        unidad = 'ml';
      }

      parsedItems.push({
        name,
        group,
        unidad,
        weight: weight || 1,
        packagePrice: packagePrice || 0,
        unitPrice: unitPrice || packagePrice || 0
      });
    }
  }
}

console.log(`Se parsearon exitosamente ${parsedItems.length} insumos.`);

// Seeding logic
async function seed() {
  try {
    const batch = writeBatch(db);

    // 1. Create unique provider
    const provId = 'prov_granor';
    const provDoc = doc(db, 'proveedores', provId);
    batch.set(provDoc, {
      id: provId,
      nombre: 'DISTRIBUIDORA DE HORTALIZAS GRANOR',
      razon: 'DISTRIBUIDORA DE HORTALIZAS GRANOR',
      rfc: 'XAXX010101000',
      dir: 'Mexicali, B.C. (Domingo: 6:00 am - 1:00 pm / Lunes a Sábado: 6:00 am - 3:00 pm)',
      email: 'Hortalizagranor@hotmail.com',
      tel: '(686) 250-3067 / 554-1346 / 555-6900 / 552-5100',
      grupo: 'Vegetales'
    });
    console.log('Proveedor registrado en el batch.');

    // 2. Clear previous collections or write new insumos and presentaciones
    // We upload each parsed item as an insumo and its presentation (if applicable)
    let insumoIndex = 1;
    for (const item of parsedItems) {
      const insumoId = `ins_${insumoIndex.toString().padStart(3, '0')}`;
      const insumoDoc = doc(db, 'insumos', insumoId);

      const costoBase = item.unitPrice || item.packagePrice || 0;
      const merma = 0;
      const iva = 16;
      const costo = costoBase; // With 0 merma, cost equals base
      const total = costo * 1.16; // With 16% IVA

      batch.set(insumoDoc, {
        id: insumoId,
        nombre: item.name,
        grupo: item.group,
        unidad: item.unidad,
        costoBase,
        costoPromedio: costoBase,
        merma,
        iva,
        costo,
        total,
        proveedorId: provId
      });

      // If weight > 1, create a presentation for the box/sack
      if (item.weight > 1) {
        const presId = `pres_${insumoId}`;
        const presDoc = doc(db, 'presentaciones', presId);
        batch.set(presDoc, {
          id: presId,
          insumoId: insumoId,
          nombre: `Caja/Saco de ${item.weight} ${item.unidad}`,
          costo: item.packagePrice,
          rend: item.weight,
          cant: item.weight,
          unidad: item.unidad,
          proveedorId: provId,
          principal: true
        });
      }

      insumoIndex++;
    }

    console.log(`Subiendo batch con ${insumoIndex - 1} insumos y presentaciones asociadas a Firestore...`);
    await batch.commit();
    console.log('¡Base de datos sembrada con éxito!');
  } catch (error) {
    console.error('Error al sembrar la base de datos:', error);
  }
}

seed();
