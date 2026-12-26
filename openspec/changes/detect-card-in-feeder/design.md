## Decisions
`findPaper` es una función pura que recibe OpenCV y la imagen. Busca candidatos por zonas
claras y por bordes, y los valida con comparaciones relativas de brillo, porque la
exposición automática del celular aclara la rampa vacía.

El contorno más grande de jscanify se mantiene sólo para Manual. El video en vivo se
analiza a 960 px en Auto; la foto se recorta desde la imagen completa.

El movimiento se mide contra la posición donde empezó a contar la estabilidad, no contra
el cuadro anterior, para que un deslizamiento lento tampoco pase.

La nitidez se mide en los bordes del papel, no en el texto, para que no dependa del contenido
de cada ficha, y sobre el video sin reducir. Se compara con la mejor de la sesión porque el
valor absoluto cambia con cada cámara. El plazo máximo evita que el alimentador, que se
pausa a los 8 s sin confirmación, quede detenido por un celular que no enfoca.

## Risks / Trade-offs
Una ficha blanca sobre un fondo igual de blanco ya no dispara en Auto. Antes disparaba,
pero en las pruebas sintéticas recortaba la tabla interior y perdía el resto de la ficha.
Los umbrales se ajustaron con imágenes simuladas; falta validarlos con celular y papel reales.
