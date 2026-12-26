## Why
En la cámara simulada del alimentador, el modo automático no ve la ficha con un lente 4:3
de 73° y toma la rampa vacía por una ficha en 9 de 12 casos: guarda fotos sin ficha o no
nota el recambio. Además cuenta como estable una ficha que todavía se mueve.

## What Changes
- Auto comprueba que lo detectado sea papel y acepta fichas desde el 15 % de la imagen.
- La estabilidad de 350 ms exige que las esquinas estén quietas.
- Auto espera a que el celular termine de enfocar, con un plazo máximo de 3,5 s.
- El destello de confirmación dura 120 ms desde que aparece en pantalla.
- Manual conserva su detector y su comportamiento.

## Impact
Detección en vivo y recorte en modo Auto. No cambia la lectura con IA, el almacenamiento,
la exportación ni el programa del ESP32.
