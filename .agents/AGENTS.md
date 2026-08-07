# Directrices de Desarrollo del Proyecto CostMaster Pro

## Formato Estándar de Números y Moneda
- **Separadores de Miles y Decimales**: Todos los montos monetarios, volúmenes, cantidades de inventario y cifras numéricas presentadas al usuario DEBEN formatearse con **separadores de miles (comas `,`)** y **separadores decimales (puntos `.`)** para garantizar máxima legibilidad y claridad visual (ej. `$1,250.50`, `$50,000.00`, `1,000.00 kg`).
- **Uso de Formateadores**: Utilizar las funciones estandarizadas `formatCurrency`, `formatNumber` y `formatPercentage` ubicadas en `src/utils/formatters.js` para cualquier salida de número en pantalla.
