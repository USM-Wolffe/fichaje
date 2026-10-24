# Prueba pendiente con cámara física

Usa una ficha ficticia sin datos personales. Sirve la app por HTTPS accesible desde el
teléfono, configura la clave local y concede permiso de cámara en ese navegador.
El servidor actual en 127.0.0.1 no es accesible desde el teléfono.

1. Abre Escanear y coloca una ficha hasta que se detecte de forma estable.
2. Comprueba que el contador suba una vez; deja la ficha quieta 10 segundos.
   Debe seguir en una captura y mostrar que debes retirarla.
3. Retírala completamente durante al menos medio segundo. Espera a que termine el
   intervalo entre capturas, coloca otra y comprueba un único incremento adicional.
4. Mueve brevemente la ficha o tapa un borde: una pérdida breve no debe rearmar.
5. Con una ficha ya capturada delante, alterna Auto/Manual/Auto. No debe recapturarla
   automáticamente. Manual sigue siendo una acción explícita que puede repetir fotos.
6. Vuelve al inicio y comprueba las miniaturas/estados en ese mismo navegador.

Si falla guardar una foto, no avances la ficha: activa Manual y reintenta. Si el detector
nunca llega a ver ausencia entre dos fichas, usa Manual y registra el caso.

Resultado que hay que anotar: dispositivo/navegador, número de fichas, número de capturas,
duplicados, pérdidas y errores. Este documento describe una prueba **pendiente**, no
un resultado ya obtenido por Codex.
