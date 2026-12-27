"""Relatos visuales universales, pistas claras y temas SVG animados para capítulos 02–13."""
from __future__ import annotations

DOMAIN_STORIES: dict[str, dict] = {
    "02": {
        "visualTheme": "code",
        "storyLead": "Imagina darle a un robot ayudante una receta paso a paso: lee una lista ordenada, vuelve a intentar con calma si algo falla, guarda la contraseña en un cajón cerrado y apunta todo en su bitácora.",
        "guidedSteps": [
            {"label": "Registrar mensaje en bitácora", "cmd": "log INFO inicio", "why": "El programa anota qué está haciendo en este instante."},
            {"label": "Definir puerto de entrada", "cmd": "env set PORT=8080", "why": "Pasa un ajuste desde afuera sin tocar el código fuente."},
            {"label": "Definir URL de servicio", "cmd": "env set API_URL=https://api.example.test", "why": "Guarda a qué dirección conectarse de forma flexible."},
            {"label": "Reintentar tarea segura", "cmd": "retry sync-inventory", "why": "Repite una operación con pausa progresiva sin duplicar resultados."},
            {"label": "Validar variables de entorno", "cmd": "env validate", "why": "Confirma que ninguna clave obligatoria falte antes de arrancar."},
        ],
        "hints": {
            "q0": "Piensa en escribir instrucciones claras una sola vez para no repetir clics a mano todos los días.",
            "builder": "Primero lees ajustes externos, verificas que sean válidos, ejecutas sin duplicar efectos y registras la salida limpia.",
            "q1": "Separar los avisos normales de los errores ayuda a detectar fallas al instante.",
            "q2": "Nunca dejes contraseñas escritas directamente dentro del código.",
        },
        "glossaryExtra": {
            "Script": "Lista ordenada de instrucciones para que la computadora haga una tarea repetitiva sin errores humanos.",
            "Idempotencia": "Poder ejecutar la misma acción más de una vez y obtener exactamente el mismo resultado limpio.",
            "Backoff": "Esperar un poco más entre cada reintento (1s, 2s, 4s) para no saturar un servicio ocupado.",
        },
    },
    "03": {
        "visualTheme": "linux",
        "storyLead": "Una computadora por dentro funciona como una casa con cuartos ordenados: un cuarto para las reglas (/etc), un diario con todo lo que ocurre (/var/log), llaves específicas por persona (permisos) y control para pausar programas trabados.",
        "guidedSteps": [
            {"label": "Ver en qué carpeta estoy", "cmd": "pwd", "why": "Muestra tu ubicación exacta dentro del árbol de carpetas."},
            {"label": "Listar diarios del sistema", "cmd": "ls /var/log", "why": "Muestra los registros guardados por la máquina."},
            {"label": "Leer el archivo de incidentes", "cmd": "cat /var/log/app.log", "why": "Abre el registro para descubrir qué falló."},
            {"label": "Crear carpeta de diagnóstico", "cmd": "mkdir /tmp/diag", "why": "Crea un espacio temporal limpio para tus reportes."},
            {"label": "Ver procesos encendidos", "cmd": "ps", "why": "Lista los programas activos con su número de proceso (PID)."},
        ],
        "hints": {
            "q0": "`pwd` muestra dónde estás parado y `ls` enseña qué hay dentro de la carpeta.",
            "builder": "Siempre miras los registros en `/var/log` antes de decidir qué proceso detener.",
            "q1": "`grep` funciona como un colador rápido que deja pasar únicamente las líneas que coinciden.",
            "q2": "Evita dar permiso total (`chmod 777`); entrega solo la llave necesaria a cada usuario.",
        },
        "glossaryExtra": {
            "Linux": "El sistema operativo que impulsa la gran mayoría de servidores, contenedores y nubes por su estabilidad y control.",
            "PID": "El número único con el que el sistema identifica cada programa en marcha.",
        },
    },
    "04": {
        "visualTheme": "network",
        "storyLead": "Cada vez que abres una web ocurre un viaje rápido en cadena: la libreta de direcciones (DNS) encuentra la casa correcta, el portero (Firewall) abre solo la puerta segura 443 y el sobre lacrado (TLS) confirma que nadie espíe tus datos.",
        "guidedSteps": [
            {"label": "Consultar dirección DNS", "cmd": "dig app.example.test", "why": "Traduce el nombre fácil del sitio a su dirección numérica IP."},
            {"label": "Comprobar candado HTTPS", "cmd": "curl -I https://app.example.test/health", "why": "Verifica el certificado y lee la respuesta HTTP del servidor."},
            {"label": "Diagnosticar red por capas", "cmd": "osi diagnose app.example.test", "why": "Revisa en orden DNS, puerto, TLS y aplicación."},
        ],
        "hints": {
            "q0": "DNS es la libreta que convierte nombres fáciles en direcciones IP.",
            "builder": "Empieza desde la base hasta arriba: dirección (DNS) → puerta (puerto) → candado (TLS) → aplicación.",
            "q1": "El puerto 443 es la puerta estándar para el tráfico web cifrado (HTTPS).",
            "q2": "El certificado TLS prueba identidad y evita que terceros lean el mensaje en el camino.",
        },
        "glossaryExtra": {
            "DNS": "El directorio global que traduce nombres legibles en direcciones IP.",
            "TLS": "El sello digital que cifra tus mensajes para que viajen seguros por internet.",
        },
    },
    "05": {
        "visualTheme": "server",
        "storyLead": "En vez de dejar que todo el público entre directo a la cocina de tu aplicación, colocas una recepción veloz al frente (Nginx). La recepción revisa las reglas antes de colgarlas y cierra todas las puertas traseras con un firewall.",
        "guidedSteps": [
            {"label": "Configurar nombre del sitio", "cmd": "nginx set server_name app.example.test", "why": "Indica a qué dominio responde esta recepción."},
            {"label": "Conectar backend interno", "cmd": "nginx set proxy_pass http://127.0.0.1:3000", "why": "Enruta pedidos limpios hacia tu app oculta detrás."},
            {"label": "Validar sintaxis antes", "cmd": "nginx test", "why": "Comprueba cero errores antes de aplicar cambios."},
            {"label": "Recargar sin desconectar", "cmd": "nginx reload", "why": "Actualiza el servidor en caliente sin tirar el servicio."},
            {"label": "Revisar reglas de firewall", "cmd": "ufw status", "why": "Verifica qué puertas quedan abiertas al público."},
        ],
        "hints": {
            "q0": "Un proxy inverso recibe todas las visitas por delante y protege los servicios internos.",
            "builder": "Edita → valida sintaxis → recarga sin caída → cierra puertos internos en UFW.",
            "q1": "Error 502 indica que Nginx contestó al frente, pero el programa de atrás está apagado o en otro puerto.",
            "q2": "Siempre ejecuta `nginx test` antes de recargar configuración en producción.",
        },
        "glossaryExtra": {
            "Proxy Inverso": "Servidor frontal que recibe peticiones de usuarios y las reparte de forma segura hacia adentro.",
            "UFW": "Firewall amigable para abrir únicamente los puertos necesarios como 22, 80 y 443.",
        },
    },
    "06": {
        "visualTheme": "containers",
        "storyLead": "Empaquetar una app en Docker es como preparar una lonchera sellada a partir de una receta fija (Dockerfile): lleva lo necesario para funcionar idéntica en tu computadora o en la nube, mientras tus datos importantes viven aparte en una mochila (Volumen).",
        "guidedSteps": [
            {"label": "Construir caja desde receta", "cmd": "docker build -t api:1.0 .", "why": "Crea una imagen inmutable por capas listas para correr."},
            {"label": "Crear red privada", "cmd": "docker network create app-net", "why": "Permite que contenedores conversen por nombre sin abrirse al exterior."},
            {"label": "Ver contenedores vivos", "cmd": "docker ps", "why": "Muestra qué cajas están encendidas ahora mismo."},
            {"label": "Inspeccionar bitácora viva", "cmd": "docker logs api", "why": "Lee lo que está imprimiendo tu aplicación por dentro."},
        ],
        "hints": {
            "q0": "Un contenedor junta código y dependencias para que funcione igual en cualquier máquina.",
            "builder": "Base ligera versionada → dependencias en caché → tu app con dueño no-root → arranque sin privilegios.",
            "q1": "La imagen es el molde guardado; el contenedor es una copia encendida trabajando.",
            "q2": "El volumen guarda archivos valiosos fuera del contenedor para que sobrevivan reinicios.",
        },
        "glossaryExtra": {
            "Dockerfile": "Archivo de texto con los pasos exactos para construir una imagen Docker limpia.",
            "Usuario no-root": "Ejecutar la app con un permiso normal en vez del administrador total para contener riesgos.",
        },
    },
    "07": {
        "visualTheme": "orchestration",
        "storyLead": "Kubernetes funciona como un director de flota automático: le dices en un archivo «mantén siempre listos 2 o 3 barcos» (Pods), les hace un chequeo de salud antes de subir pasajeros y reemplaza cualquiera que falle sin detener el viaje.",
        "guidedSteps": [
            {"label": "Listar despliegues activos", "cmd": "kubectl get deployments", "why": "Muestra las flotas declaradas en el clúster."},
            {"label": "Aplicar plano YAML", "cmd": "kubectl apply -f deployment.yaml", "why": "Entrega el estado deseado al servidor API."},
            {"label": "Ver estado de los Pods", "cmd": "kubectl get pods", "why": "Comprueba cuáles ya están en estado Running y Ready."},
            {"label": "Confirmar avance sin cortes", "cmd": "kubectl rollout status deployment/api", "why": "Verifica que la nueva versión reemplazó a la anterior con salud."},
        ],
        "hints": {
            "q0": "Kubernetes vigila todo el tiempo que el sistema real coincida con tu archivo YAML.",
            "builder": "Declaras límites y chequeo médico → aplicas YAML → verificas Pods → confirmas rollout.",
            "q1": "`readinessProbe` comprueba si un Pod ya está sano para empezar a recibir tráfico real.",
            "q2": "Un `Service` ofrece una dirección estable aunque los Pods cambien de IP al reiniciarse.",
        },
        "glossaryExtra": {
            "Pod": "La unidad más pequeña en Kubernetes que envuelve uno o más contenedores compartiendo red.",
            "ReadinessProbe": "Prueba de salud automática que decide cuándo un Pod está listo para atender usuarios.",
        },
    },
    "08": {
        "visualTheme": "iac",
        "storyLead": "En vez de armar servidores haciendo cientos de clics que luego olvidas, escribes un plano con Terraform como si fuera un instructivo LEGO: miras la vista previa antes de construir (`plan`), aplicas en orden (`apply`) y detectas cualquier cambio manual (`drift`).",
        "guidedSteps": [
            {"label": "Dar formato al plano HCL", "cmd": "terraform fmt", "why": "Ordena automáticamente la lectura del código."},
            {"label": "Validar reglas del plano", "cmd": "terraform validate", "why": "Comprueba sintaxis y referencias antes de construir."},
            {"label": "Simular cambios previos", "cmd": "terraform plan", "why": "Muestra exactamente qué se creará, cambiará o borrará sin tocar nada."},
            {"label": "Aplicar plan verificado", "cmd": "terraform apply", "why": "Construye o sincroniza la infraestructura aprobada."},
        ],
        "hints": {
            "q0": "Guardar infraestructura como código permite versionarla, revisarla y recrearla sin errores manuales.",
            "builder": "Ordena y valida el código → revisa el plan completo → aplica → destruye solo lo necesario.",
            "q1": "`Drift` ocurre cuando la realidad cambia a mano y deja de coincidir con el código.",
            "q2": "Revisar `terraform plan` evita destruir bases de datos o redes por descuido.",
        },
        "glossaryExtra": {
            "Drift": "Diferencia entre lo declarado en tu código Terraform y lo que realmente existe en la nube.",
            "State": "Archivo mapa donde Terraform recuerda qué recursos creó y cómo se conectan.",
        },
    },
    "09": {
        "visualTheme": "cicd",
        "storyLead": "Un pipeline CI/CD es una línea de revisión automática que acompaña cada cambio: primero revisa escritura (`lint`), empaca una sola caja reutilizable (`build`), corre pruebas automáticas (`test`) y solo entrega (`deploy`) desde `main` con secretos seguros.",
        "guidedSteps": [
            {"label": "Validar flujo del pipeline", "cmd": "pipeline validate", "why": "Verifica dependencias entre etapas y manejo seguro de secretos."},
            {"label": "Probar en rama temporal", "cmd": "pipeline run push feature", "why": "Ejecuta lint, build y test sin tocar producción."},
            {"label": "Ejecutar entrega desde main", "cmd": "pipeline run push main", "why": "Completa todas las etapas hasta el despliegue protegido."},
        ],
        "hints": {
            "q0": "Integración y entrega continua automatizan las revisiones para evitar errores humanos.",
            "builder": "Orden seguro: revisar sintaxis (`lint`) → construir una vez (`build`) → probar (`test`) → desplegar (`deploy`).",
            "q1": "Las credenciales deben inyectarse desde el almacén secreto de CI, nunca escritas en YAML.",
            "q2": "Despliegas exactamente el mismo artefacto que superó las pruebas automáticas.",
        },
        "glossaryExtra": {
            "Pipeline": "Cadena automática de pasos en orden que valida y publica cambios de código.",
            "Lint": "Revisor automático veloz que detecta errores de formato y reglas básicas al instante.",
        },
    },
    "10": {
        "visualTheme": "observability",
        "storyLead": "Observar un sistema es como ser piloto o médico con tres instrumentos en vivo: métricas (el termómetro que avisa si algo tarda), logs (el diario con la razón exacta) y trazas (el mapa que muestra en qué salto se atoró una visita).",
        "guidedSteps": [
            {"label": "Filtrar errores en bitácora", "cmd": "logs filter pool", "why": "Encuentra las líneas exactas donde fallaron conexiones."},
            {"label": "Trazar camino de petición", "cmd": "trace inspect checkout", "why": "Descubre cuántos milisegundos consumió cada servicio."},
            {"label": "Calibrar alerta útil", "cmd": "alert set api-latency 300", "why": "Define un aviso accionable basado en experiencia real."},
            {"label": "Confirmar mejora de latencia", "cmd": "metrics set checkout latency 180", "why": "Registra la recuperación tras aplicar la solución."},
            {"label": "Cerrar alerta resuelta", "cmd": "alert resolve api-latency", "why": "Deja limpio el tablero una vez verificada la salud."},
        ],
        "hints": {
            "q0": "Métricas detectan el síntoma; logs y trazas revelan dónde y por qué ocurrió.",
            "builder": "Primero miras la métrica lenta, investigas logs y trazas, mitigas y cierras la alerta.",
            "q1": "Silenciar una alarma sin arreglar el problema oculta una falla activa.",
            "q2": "Correlacionar señales evita adivinar y acorta el tiempo de recuperación.",
        },
        "glossaryExtra": {
            "Latencia p99": "El tiempo que tarda el 99% más lento de las visitas; revela problemas que el promedio esconde.",
            "OpenTelemetry": "Estándar abierto para recolectar métricas, logs y trazas conectadas entre servicios.",
        },
    },
    "11": {
        "visualTheme": "cloud",
        "storyLead": "Trabajar en la nube significa rentar capacidad segura en centros de datos globales: separas barrios privados de puertas públicas (VPC), das llaves pequeñas por rol (IAM), pones respaldo en dos zonas y apagas lo que ya no usas.",
        "guidedSteps": [
            {"label": "Unir subred pública y privada", "cmd": "topology connect public-subnet private-subnet", "why": "Conecta de forma controlada sin exponer bases de datos a internet."},
            {"label": "Quitar permiso administrador", "cmd": "iam revoke dev admin", "why": "Elimina privilegios totales innecesarios."},
            {"label": "Dar acceso mínimo necesario", "cmd": "iam grant deploy read-only", "why": "Otorga exactamente la capacidad requerida para operar."},
            {"label": "Activar respaldo Multi-AZ", "cmd": "sla set 99.9 2", "why": "Distribuye la carga en al menos dos zonas independientes."},
            {"label": "Optimizar costo de instancias", "cmd": "cost optimize web-tier", "why": "Ajusta recursos ociosos sin perder estabilidad."},
        ],
        "hints": {
            "q0": "Mínimo privilegio entrega solo los permisos indispensables para la tarea.",
            "builder": "Asegura identidades IAM → separa red privada → configura respaldo Multi-AZ → optimiza gasto.",
            "q1": "Usar dos zonas (Multi-AZ) evita caídas si falla un centro de datos entero.",
            "q2": "Las bases de datos y cargas internas viven siempre en subredes privadas.",
        },
        "glossaryExtra": {
            "IAM": "Sistema de identidad y llaves que controla quién puede acceder a cada recurso cloud.",
            "Multi-AZ": "Repartir tu aplicación en varios centros de datos independientes para resistir fallos físicos.",
        },
    },
    "12": {
        "visualTheme": "workflow",
        "storyLead": "Incluso con buenas herramientas, el flujo humano marca la diferencia: limitar tareas abiertas a la vez (WIP) termina más rápido cada entrega, los checks garantizan calidad y las revisiones tras fallos buscan arreglar el sistema sin culpar personas.",
        "guidedSteps": [
            {"label": "Priorizar primera tarea", "cmd": "backlog prioritize API-42 1", "why": "Ordena qué aporta mayor valor primero."},
            {"label": "Mover respetando límite WIP", "cmd": "kanban move API-42 in-progress", "why": "Evita saturar al equipo con trabajo a medio terminar."},
            {"label": "Validar checks automáticos", "cmd": "pr checks PR-12 pass", "why": "Confirma calidad integrada antes de revisar."},
            {"label": "Aprobar revisión entre pares", "cmd": "review approve PR-12", "why": "Comparte contexto y valida diseño con otro ingeniero."},
            {"label": "Completar fusión limpia", "cmd": "pr merge PR-12", "why": "Cierra la entrega cumpliendo la Definition of Done."},
        ],
        "hints": {
            "q0": "Limitar el trabajo abierto en progreso acelera las entregas terminadas de verdad.",
            "builder": "Prioriza → mueve con límite WIP → corre checks → aprueba revisión → integra.",
            "q1": "Un postmortem sin culpas mejora procesos y alertas para que el error no vuelva a ocurrir.",
            "q2": "Las métricas DORA miden velocidad estable de entrega y rapidez de recuperación.",
        },
        "glossaryExtra": {
            "Límite WIP": "Tope de tareas simultáneas en curso para evitar bloqueos y cambios constantes de foco.",
            "Postmortem blameless": "Análisis abierto tras un incidente enfocado en mejorar el sistema, no en buscar culpables.",
        },
    },
    "13": {
        "visualTheme": "devsecops",
        "storyLead": "DevSecOps integra la seguridad desde el primer trazo en lugar de dejarla para el final: detecta secretos antes del commit, revisa el código quieto (SAST), prueba la app viva (DAST) y exige firmas y mínimo privilegio al desplegar.",
        "guidedSteps": [
            {"label": "Escanear secretos expuestos", "cmd": "secret scan", "why": "Detecta llaves o tokens olvidados en el repositorio."},
            {"label": "Eliminar secreto encontrado", "cmd": "secret remove API_KEY", "why": "Limpia la credencial expuesta antes de publicar."},
            {"label": "Analizar código estático (SAST)", "cmd": "sast scan", "why": "Revisa vulnerabilidades dentro del código fuente."},
            {"label": "Probar app en ejecución (DAST)", "cmd": "dast scan", "why": "Verifica seguridad del servicio ya encendido."},
            {"label": "Validar compuerta de políticas", "cmd": "policy check", "why": "Confirma firma verificada y ejecución sin privilegios root."},
        ],
        "hints": {
            "q0": "Mover la seguridad hacia la izquierda significa verificarla desde el inicio del desarrollo.",
            "builder": "Quita secretos → corrige análisis estático (SAST) → valida en vivo (DAST) → aprueba políticas.",
            "q1": "SAST inspecciona código en reposo; DAST prueba la aplicación cuando está corriendo.",
            "q2": "Siempre rota/cambia una clave filtrada además de retirarla del código.",
        },
        "glossaryExtra": {
            "SAST": "Análisis automático que inspecciona el código fuente sin ejecutarlo para hallar vulnerabilidades.",
            "DAST": "Prueba de seguridad que interactúa con la aplicación ya encendida buscando debilidades.",
        },
    },
}
