# Fichaje / FichaScan

Escáner de fichas de contacto de Admisión USM. Captura y guarda imágenes en el
navegador, extrae campos mediante Gemini o Bedrock y exporta Excel + imágenes.

## Ejecutar localmente

Requisitos del piloto: Node.js y npm (probado con Node 24.19.0 y npm 11.17.0).

```powershell
npm ci --ignore-scripts
Copy-Item .env.example .env.local
npm run dev -- --hostname 127.0.0.1 --port 3100
```

Abre [http://127.0.0.1:3100](http://127.0.0.1:3100). La clave de desarrollo del ejemplo
es **piloto-local**. En el clon instalado durante el piloto `.env.local` ya está creado.
Ese archivo se ignora en Git. No es una configuración para publicar en Internet.

Para producción local: `npm run build`, luego `npm run start -- --hostname 127.0.0.1 --port 3100`.
Detén el servidor de la terminal con Ctrl+C. Sólo un servidor puede ocupar ese puerto.

La cámara requiere permiso del navegador. `127.0.0.1` sirve para este computador;
desde un celular apunta al propio celular. Para probar con el teléfono necesitas
una dirección HTTPS accesible desde él y configurar el entorno correspondiente.
Una captura se guarda en IndexedDB de ese navegador/origen, no en una base de datos
central. Cambiar dispositivo u origen no transfiere las fichas.

## Extracción con IA

Puedes abrir la app y probar captura sin claves de IA. Para extraer campos configura
en `.env.local` uno de los proveedores existentes y reinicia el servidor:

- `LLM_PROVIDER=gemini` y `GEMINI_API_KEY`.
- `LLM_PROVIDER=bedrock`, `AWS_BEARER_TOKEN_BEDROCK` y, si corresponde,
  `AWS_REGION` / `BEDROCK_MODEL_ID`.

El piloto no configuró credenciales de IA, no envió fichas y no verificó precisión OCR.
Los proveedores de extracción de esta app son distintos de los asistentes que
desarrollan el código (Codex/Claude/Cursor). Suscripciones de asistentes no configuran
automáticamente las credenciales de Gemini o Bedrock.

## Mejora del piloto: una captura por presencia continua

En Auto, una ficha estable dispara una vez. La cámara espera 350 ms continuos sin
detectar ficha para rearmarse; mantiene la espera mínima de 2000 ms y los 350 ms de
estabilidad. Muestra «Retira la ficha para escanear la siguiente» al terminar.

Una pérdida breve de detección no rearma. Un error del detector interrumpe estabilidad
y conserva el bloqueo. Si falla el guardado, el aviso pide activar Manual y reintentar;
no indica retirar una ficha que no se guardó.

Esto prepara el flujo para ensayar un alimentador, pero no controla motores ni demuestra
retirada física. Dos fichas que se sustituyen sin un intervalo visible de ausencia
pueden requerir Manual. La captura manual no activa la protección automática; reabrir
la pantalla reinicia el estado local. No hay deduplicación por contenido de imagen.

## Detección con el alimentador

En Auto, `lib/paper-detection.ts` busca la ficha y comprueba que parezca papel: forma de
ficha, bordes más claros que el fondo inmediato y como máximo un lado cortado. Así acepta
una ficha que ocupa desde el 15 % de la imagen y no confunde la rampa negra vacía con una
hoja. Los 350 ms de estabilidad exigen además que las esquinas casi no se muevan (1,2 %
del ancho de la imagen). Manual conserva el detector anterior de jscanify.

Auto también espera el enfoque (`lib/sharpness.ts`): mide la nitidez en los bordes del papel
y dispara cuando deja de cambiar 400 ms y se acerca a la mejor vista en la sesión. La primera
ficha espera al menos 1,2 s. Si el celular no enfoca, toma la foto a los 3,5 s.

Una ficha blanca sobre una mesa igual de blanca no se detecta en Auto; usa un fondo que
contraste o Manual. El destello blanco de 120 ms al guardar es la señal que espera el
alimentador: no cambiarlo sin ajustar también el programa del ESP32.

Las imágenes de `tests/fixtures/alimentador/` son simuladas, no fotos. Falta probar con un
celular y la máquina reales.

## Verificar

```powershell
npm test
npm run typecheck
npm run lint
npm run build
openspec validate --all --strict --no-interactive
```

Los tests usan Node Test Runner y el TypeScript ya instalado, sin nuevas dependencias.
No acceden a cámara, IndexedDB ni proveedores externos. El último comando requiere
la CLI OpenSpec instalada; fue probado con 1.14.1.

## AI Software Factory aplicada

`openspec/` contiene requisitos y plan versionados. `STATE.md` en el checkout principal
guarda memoria operativa. `.factory/handoffs/auto-capture-once.md` permite retomar desde
otro asistente. Los cambios se desarrollan en `factory/auto-capture-once`, con su worktree.

Desde el checkout principal instalado, usando el spike hermano:

```powershell
python ../ai-software-factory-spike/factory.py status
python ../ai-software-factory-spike/factory.py doctor
```

En un worktree, su STATE.md es una copia histórica; el CLI resuelve el checkout
principal. Si descargaste este proyecto por separado, conserva/descarga también el
spike y ajusta la ruta al CLI. Ejecutar la app no requiere factory.

Ver [resultado del piloto](docs/pilot/RESULTADOS.md) y [prueba con fichas físicas](docs/pilot/PRUEBA-CELULAR.md).
