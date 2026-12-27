#!/usr/bin/env python3
"""Genera archivos JSON declarativos para los capítulos 02–13 a partir de content.py y paquetes 3D por dominio."""
from __future__ import annotations

import json
from pathlib import Path

from content import WEEKS
from domain_stories import DOMAIN_STORIES
from schema import validate_chapter_data

ROOT = Path(__file__).resolve().parent
CHAPTERS_DIR = ROOT / "chapters"

LAB_META = {
    "02": ("code", "lenguaje", "Código y Automatización"),
    "03": ("linux", "linux", "Linux y Procesos"),
    "04": ("network", "redes", "Redes y Seguridad"),
    "05": ("server", "servidores", "Servidores y Proxy"),
    "06": ("containers", "contenedores", "Contenedores Docker"),
    "07": ("orchestration", "kubernetes", "Kubernetes"),
    "08": ("iac", "iac", "Infraestructura como Código"),
    "09": ("cicd", "cicd", "Pipelines CI/CD"),
    "10": ("observability", "observabilidad", "Observabilidad"),
    "11": ("cloud", "cloud", "Cloud"),
    "12": ("workflow", "ingenieria", "Ingeniería de Software"),
    "13": ("devsecops", "devsecops", "DevSecOps"),
}

DOMAIN_PACKS = {
    "02": {
        "analogy": {
            "title": "Analogía 3D: La Cocina Automatizada",
            "subtitle": "Entiende entrada, proceso idempotente, reintento y secretos fuera de la receta.",
            "steps": [
                {"id": "input", "label": "1. Ingredientes (Entrada)", "actionLabel": "Leer inventario JSON", "zone": "mesa",
                 "analogyText": "Un script no adivina: lee datos estructurados (`servidores.json`) para decidir qué procesar.", "gitTerm": "Entrada JSON / Variables de entorno"},
                {"id": "retry", "label": "2. Reintento seguro", "actionLabel": "Reintentar sin duplicar", "zone": "bandeja",
                 "analogyText": "Si el proveedor tarda, reintentas con espera progresiva (`backoff`) sin cobrar dos veces.", "gitTerm": "Idempotencia y backoff exponencial"},
                {"id": "vault", "label": "3. Caja fuerte", "actionLabel": "Separar llaves de la receta", "zone": "boveda",
                 "analogyText": "Nunca escribes la llave del local en el menú impreso; la lees de una caja fuerte al arrancar.", "gitTerm": "Variables de entorno (`env validate`)"},
                {"id": "logs", "label": "4. Bitácora", "actionLabel": "Registrar eventos estructurados", "zone": "rama",
                 "analogyText": "Cada paso deja registro claro (`INFO`, `WARN`, `ERROR`) para depurar sin adivinar.", "gitTerm": "Logging estructurado (`log INFO ...`)"},
            ],
        },
        "diagram": {
            "title": "Flujo de un script de automatización seguro",
            "subtitle": "Inspecciona cada nodo y simula qué falla cuando se hardcodean secretos o faltan reintentos.",
            "nodes": [
                {"id": "env-vars", "label": "Env & Config", "sublabel": "PORT / API_URL", "x": 85, "y": 95, "command": "env set / validate",
                 "normal": "Inyecta configuración y credenciales en tiempo de ejecución fuera del código fuente.",
                 "failureTitle": "Secretos en el repositorio", "failure": "Un token hardcodeado termina clonado y expuesto en el historial Git.", "cascade": ["script-core", "http-retry"]},
                {"id": "script-core", "label": "Lógica Pura", "sublabel": "Python / Go / JS", "x": 255, "y": 95, "command": "findDown(servers)",
                 "normal": "Procesa entradas deterministas en funciones pequeñas, fáciles de probar automáticamente.",
                 "failureTitle": "Script frágil sin validación", "failure": "Entradas nulas o vacías tumban el proceso con tracebacks crípticos.", "cascade": ["http-retry", "log-sink"]},
                {"id": "http-retry", "label": "Reintentos", "sublabel": "Backoff 1s·2s·4s", "x": 425, "y": 95, "command": "retry <job>",
                 "normal": "Absorbe fallos transitorios de red sin duplicar efectos gracias a la idempotencia.",
                 "failureTitle": "Efectos duplicados en reintento", "failure": "Ejecutar dos veces crea registros duplicados o satura el servidor destino.", "cascade": ["log-sink"]},
                {"id": "log-sink", "label": "Bitácora", "sublabel": "INFO / ERROR", "x": 585, "y": 95, "command": "log ERROR msg",
                 "normal": "Emite eventos trazables con severidad y contexto para diagnóstico rápido.",
                 "failureTitle": "Silencio o logs con secretos", "failure": "Sin logs no sabes qué falló; con contraseñas en logs creas una fuga secundaria.", "cascade": []},
            ],
            "edges": [["env-vars", "script-core"], ["script-core", "http-retry"], ["http-retry", "log-sink"]],
        },
        "builder": {
            "prompt": "Ordena los pasos para construir un script de automatización seguro y reproducible:",
            "blocks": [
                {"id": "b1", "code": "Leer configuración desde variables de entorno"},
                {"id": "b2", "code": "Validar entradas y esquema antes de ejecutar"},
                {"id": "b3", "code": "Ejecutar función idempotente con reintentos"},
                {"id": "b4", "code": "Emitir log estructurado sin secretos"},
            ],
            "distractors": [{"id": "d1", "code": "Guardar API_KEY dentro del archivo .py"}],
            "expectedOrder": ["b1", "b2", "b3", "b4"],
            "explain": "Configuración externa, validación temprana, ejecución idempotente y bitácora limpia.",
        },
        "quickCommands": ["log INFO inicio", "retry sync-inventory", "env set PORT=8080", "env set API_URL=https://api.example.test", "env validate"],
        "milestone": ("Validar configuración, logs y reintentos idempotentes", "healthcheck.py / app.log"),
    },
    "03": {
        "analogy": {
            "title": "Analogía 3D: El Edificio Linux",
            "subtitle": "Comprende carpetas del sistema, permisos rwx y procesos antes de operar servidores.",
            "steps": [
                {"id": "etc", "label": "1. Archivo de planos (/etc)", "actionLabel": "Revisar configuración en /etc", "zone": "mesa",
                 "analogyText": "`/etc` guarda las reglas del edificio (SSH, Nginx, red). No guardas documentos personales aquí.", "gitTerm": "`/etc` · Configuración del sistema"},
                {"id": "var", "label": "2. Libro de novedades (/var/log)", "actionLabel": "Inspeccionar incidentes en /var/log", "zone": "bandeja",
                 "analogyText": "Cada incidente del edificio queda escrito en `/var/log`. Es tu primera parada al depurar.", "gitTerm": "`/var/log` · Logs y estado"},
                {"id": "perm", "label": "3. Llaves por rol (chmod)", "actionLabel": "Cerrar permisos de secretos", "zone": "boveda",
                 "analogyText": "No le das llave maestra (`777`) a todo el mundo: cada usuario solo abre lo que necesita.", "gitTerm": "Permisos `640` / `755` (`chmod`)"},
                {"id": "proc", "label": "4. Procesos (ps / kill)", "actionLabel": "Detener proceso bloqueado", "zone": "rama",
                 "analogyText": "Si una máquina del edificio se traba consumiendo energía, identificas su PID y la detienes.", "gitTerm": "`ps` y `kill <PID>`"},
            ],
        },
        "diagram": {
            "title": "Anatomía viva de un servidor Linux",
            "subtitle": "Haz clic en cada subsistema para entender cómo interactúan shell, VFS, procesos y permisos.",
            "nodes": [
                {"id": "shell", "label": "Shell POSIX", "sublabel": "bash / sh", "x": 85, "y": 95, "command": "pwd / ls / cd",
                 "normal": "Interpreta tus comandos y los traduce en llamadas al kernel Linux.",
                 "failureTitle": "Script con bashismos en dash", "failure": "Un script no-POSIX falla silenciosamente en contenedores Alpine o cron mínimo.", "cascade": ["vfs", "procs"]},
                {"id": "vfs", "label": "Árbol VFS", "sublabel": "/etc · /var · /tmp", "x": 255, "y": 95, "command": "cat / touch / write",
                 "normal": "Separa configuración (`/etc`), logs (`/var/log`) y archivos temporales (`/tmp`).",
                 "failureTitle": "Disco lleno en /var/log", "failure": "Sin rotación de logs, el disco llega al 100% y bases de datos dejan de escribir.", "cascade": ["procs"]},
                {"id": "perms", "label": "Permisos rwx", "sublabel": "UID / GID", "x": 425, "y": 95, "command": "chmod 640",
                 "normal": "Aísla qué usuarios pueden leer, escribir o ejecutar binarios y secretos.",
                 "failureTitle": "Todo con chmod 777", "failure": "Cualquier proceso comprometido lee llaves privadas y modifica ejecutables.", "cascade": ["procs"]},
                {"id": "procs", "label": "Procesos & PID", "sublabel": "Kernel Scheduler", "x": 585, "y": 95, "command": "ps / kill <pid>",
                 "normal": "Administra memoria y CPU de cada servicio vivo bajo control de señales.",
                 "failureTitle": "Proceso zombi o fuga de CPU", "failure": "Un worker desbocado consume el 100% de CPU y congela el servidor SSH.", "cascade": []},
            ],
            "edges": [["shell", "vfs"], ["vfs", "procs"], ["perms", "procs"]],
        },
        "builder": {
            "prompt": "Ordena la secuencia correcta para diagnosticar un incidente en un servidor Linux sin escritorio:",
            "blocks": [
                {"id": "b1", "code": "pwd && ls /var/log (ubicar logs del sistema)"},
                {"id": "b2", "code": "cat /var/log/app.log (leer el error real)"},
                {"id": "b3", "code": "ps (identificar procesos activos y PIDs)"},
                {"id": "b4", "code": "kill <PID> (detener solo el proceso anómalo)"},
            ],
            "distractors": [{"id": "d1", "code": "chmod -R 777 /etc"}],
            "expectedOrder": ["b1", "b2", "b3", "b4"],
            "explain": "Primero lees evidencia en logs, luego inspeccionas procesos y actúas de forma quirúrgica.",
        },
        "quickCommands": ["pwd", "ls /var/log", "cat /var/log/app.log", "mkdir /tmp/diag", "ps"],
        "milestone": ("Diagnosticar logs, carpetas y procesos en Linux", "/var/log/summary.txt"),
    },
    "04": {
        "analogy": {
            "title": "Analogía 3D: El Servicio Postal Cifrado",
            "subtitle": "Sigue el viaje de una petición desde el nombre de dominio hasta el apretón TLS.",
            "steps": [
                {"id": "dns", "label": "1. Directorio DNS", "actionLabel": "Traducir dominio a IP", "zone": "mesa",
                 "analogyText": "Tu navegador no sabe dónde vive `api.ejemplo.test`; primero consulta al directorio telefónico DNS.", "gitTerm": "Resolución DNS (`dig host`)"},
                {"id": "fw", "label": "2. Caseta Firewall", "actionLabel": "Cruzar puerto 443", "zone": "bandeja",
                 "analogyText": "La puerta 22 (SSH) y la 443 (HTTPS) tienen portero: el firewall bloquea puertos innecesarios.", "gitTerm": "Puertos TCP y Firewall"},
                {"id": "tls", "label": "3. Sobre lacrado TLS", "actionLabel": "Verificar certificado válido", "zone": "boveda",
                 "analogyText": "Antes de enviar datos, compruebas el sello oficial del destinatario para evitar suplantación.", "gitTerm": "TLS / HTTPS (`curl -I`)"},
                {"id": "osi", "label": "4. Diagnóstico por capas", "actionLabel": "Aislar capa exacta del fallo", "zone": "rama",
                 "analogyText": "Si el paquete no llega, revisas en orden: nombre → puerta → sello → aplicación.", "gitTerm": "Modelo OSI (`osi diagnose`)"},
            ],
        },
        "diagram": {
            "title": "Ruta de red: Cliente → DNS → Firewall → TLS → App",
            "subtitle": "Haz clic en cada salto y simula su fallo para aprender a diagnosticar en minutos.",
            "nodes": [
                {"id": "dns", "label": "DNS", "sublabel": "Nombre → IP", "x": 85, "y": 95, "command": "dig <host>",
                 "normal": "Traduce nombres legibles a direcciones IP vigentes respetando el TTL.",
                 "failureTitle": "Registro DNS apuntando a IP vieja", "failure": "El cliente golpea un servidor apagado aunque el nuevo clúster esté sano.", "cascade": ["firewall", "tls", "app"]},
                {"id": "firewall", "label": "Firewall", "sublabel": "Puertos 22 / 443", "x": 255, "y": 95, "command": "Puertos TCP/UDP",
                 "normal": "Aplica deny-by-default y abre exclusivamente los puertos requeridos.",
                 "failureTitle": "Puerto 443 cerrado o 0.0.0.0 abierto", "failure": "Si cierras 443 hay timeout total; si abres todo expones bases de datos.", "cascade": ["tls", "app"]},
                {"id": "tls", "label": "TLS / HTTPS", "sublabel": "Certificado + SAN", "x": 425, "y": 95, "command": "curl -I https://...",
                 "normal": "Cifra el tráfico en tránsito y verifica identidad del servidor.",
                 "failureTitle": "Certificado expirado o SAN incorrecto", "failure": "Navegadores y clientes API rechazan la conexión por riesgo de MitM.", "cascade": ["app"]},
                {"id": "app", "label": "HTTP / App", "sublabel": "200 OK · Headers", "x": 585, "y": 95, "command": "osi diagnose <host>",
                 "normal": "Responde peticiones HTTP válidas con encabezados de seguridad.",
                 "failureTitle": "Fallo en capa 7 oculto tras red sana", "failure": "DNS y TLS pasan, pero la app devuelve 500 o redirecciones infinitas.", "cascade": []},
            ],
            "edges": [["dns", "firewall"], ["firewall", "tls"], ["tls", "app"]],
        },
        "builder": {
            "prompt": "Ordena los pasos de diagnóstico cuando un usuario reporta «la web no carga»:",
            "blocks": [
                {"id": "b1", "code": "dig api.example.test (verificar resolución DNS)"},
                {"id": "b2", "code": "Comprobar conectividad TCP al puerto 443"},
                {"id": "b3", "code": "curl -I https://api.example.test (validar TLS y HTTP)"},
                {"id": "b4", "code": "osi diagnose api.example.test (confirmar capa raíz)"},
            ],
            "distractors": [{"id": "d1", "code": "Reiniciar la base de datos sin mirar DNS"}],
            "expectedOrder": ["b1", "b2", "b3", "b4"],
            "explain": "De capa inferior/resolución hacia capa de aplicación: DNS → puerto → TLS → HTTP.",
        },
        "quickCommands": ["dig app.example.test", "curl -I https://app.example.test/health", "osi diagnose app.example.test"],
        "milestone": ("Trazar DNS, TLS y encabezados HTTP de extremo a extremo", "diagnóstico de red verificado"),
    },
    "05": {
        "analogy": {
            "title": "Analogía 3D: La Recepción del Hotel",
            "subtitle": "Entiende por qué Nginx actúa como fachada frente a tus procesos internos.",
            "steps": [
                {"id": "facade", "label": "1. Recepción (Proxy Inverso)", "actionLabel": "Recibir tráfico en Nginx", "zone": "mesa",
                 "analogyText": "El público entra siempre por recepción (puerto 80/443), nunca directo a la cocina interna (:3000).", "gitTerm": "Reverse Proxy (`proxy_pass`)"},
                {"id": "test", "label": "2. Inspección previa", "actionLabel": "Probar sintaxis antes de recargar", "zone": "bandeja",
                 "analogyText": "Antes de cambiar los carteles del hotel, revisas que no haya errores de ortografía.", "gitTerm": "`nginx test` (`nginx -t`)"},
                {"id": "reload", "label": "3. Cambio sin caída", "actionLabel": "Recargar configuración validada", "zone": "boveda",
                 "analogyText": "Cambias al recepcionista en caliente sin cerrar las puertas a los huéspedes actuales.", "gitTerm": "`nginx reload`"},
                {"id": "ufw", "label": "4. Puertas traseras selladas", "actionLabel": "Bloquear puerto interno con UFW", "zone": "rama",
                 "analogyText": "Cierras con llave el acceso directo a la cocina (:3000) dejando abiertos solo 22 y 80/443.", "gitTerm": "Firewall UFW (`ufw deny 3000/tcp`)"},
            ],
        },
        "diagram": {
            "title": "Arquitectura Reverse Proxy + Firewall UFW",
            "subtitle": "Simula un 502 Bad Gateway o un puerto interno expuesto para ver el impacto.",
            "nodes": [
                {"id": "ufw", "label": "Firewall UFW", "sublabel": "22 / 80 / 443", "x": 85, "y": 95, "command": "ufw allow / deny",
                 "normal": "Filtra paquetes entrantes antes de que alcancen puertos internos.",
                 "failureTitle": "Puerto 3000 expuesto al público", "failure": "Atacantes saltan el proxy inverso, el rate limit y la terminación TLS.", "cascade": ["nginx", "upstream"]},
                {"id": "nginx", "label": "Nginx Proxy", "sublabel": "server_name", "x": 255, "y": 95, "command": "nginx set / test",
                 "normal": "Enruta por host virtual, termina TLS y cachea archivos estáticos.",
                 "failureTitle": "Reload con sintaxis rota", "failure": "Recargar sin `nginx -t` deja el proxy caído y corta todo el sitio.", "cascade": ["upstream"]},
                {"id": "cache", "label": "Caché HTTP", "sublabel": "Estáticos rápidos", "x": 425, "y": 95, "command": "Cache-Control",
                 "normal": "Sirve respuestas repetidas sin sobrecargar el proceso de aplicación.",
                 "failureTitle": "Caché de datos privados", "failure": "Cachear respuestas autenticadas filtra sesiones entre usuarios.", "cascade": []},
                {"id": "upstream", "label": "Backend :3000", "sublabel": "proxy_pass", "x": 585, "y": 95, "command": "nginx reload",
                 "normal": "Escucha solo en localhost recibiendo tráfico limpio desde Nginx.",
                 "failureTitle": "502 Bad Gateway", "failure": "`proxy_pass` apunta al puerto equivocado o el backend murió.", "cascade": []},
            ],
            "edges": [["ufw", "nginx"], ["nginx", "cache"], ["nginx", "upstream"]],
        },
        "builder": {
            "prompt": "Ordena los pasos seguros para cambiar el upstream de Nginx en producción:",
            "blocks": [
                {"id": "b1", "code": "nginx set proxy_pass http://127.0.0.1:3000"},
                {"id": "b2", "code": "nginx test (validar sintaxis antes de aplicar)"},
                {"id": "b3", "code": "nginx reload (aplicar cambio sin caída)"},
                {"id": "b4", "code": "ufw deny 3000/tcp && ufw enable"},
            ],
            "distractors": [{"id": "d1", "code": "ufw allow 3000/tcp (exponer backend crudo)"}],
            "expectedOrder": ["b1", "b2", "b3", "b4"],
            "explain": "Siempre edita → prueba sintaxis → recarga → cierra puertos internos con UFW.",
        },
        "quickCommands": ["nginx set server_name app.example.test", "nginx set proxy_pass http://127.0.0.1:3000", "nginx test", "nginx reload", "ufw status"],
        "milestone": ("Servir app vía Nginx proxy con firewall UFW endurecido", "nginx.conf + UFW activo"),
    },
    "06": {
        "analogy": {
            "title": "Analogía 3D: El Contenedor Marítimo",
            "subtitle": "Diferencia Dockerfile (plano), Imagen (caja sellada), Contenedor (proceso) y Volumen.",
            "steps": [
                {"id": "recipe", "label": "1. El Plano (Dockerfile)", "actionLabel": "Fijar base ligera y usuario no-root", "zone": "mesa",
                 "analogyText": "No usas `:latest` ni metes al administrador (`root`) dentro de cada caja de carga.", "gitTerm": "Dockerfile (`FROM ...-alpine`, `USER`)"},
                {"id": "image", "label": "2. Caja Sellada (Imagen)", "actionLabel": "Construir imagen por capas", "zone": "bandeja",
                 "analogyText": "Empaquetas código y dependencias en capas ordenadas: si el código cambia, reutilizas dependencias.", "gitTerm": "`docker build -t api:1.0 .`"},
                {"id": "run", "label": "3. Carga en Puerto (Contenedor)", "actionLabel": "Arrancar en red bridge", "zone": "boveda",
                 "analogyText": "Dos contenedores hablan por su nombre dentro de una red privada sin exponerse de más.", "gitTerm": "`docker run` + `docker network`"},
                {"id": "vol", "label": "4. Almacén Persistente", "actionLabel": "Separar datos del contenedor", "zone": "rama",
                 "analogyText": "Si reemplazas la caja, los datos importantes viven fuera en un almacén independiente.", "gitTerm": "Volúmenes y `.dockerignore`"},
            ],
        },
        "diagram": {
            "title": "Cadena de empaque Docker segura",
            "subtitle": "Explora cada bloque y simula qué pasa al usar `latest`, correr como `root` o perder volúmenes.",
            "nodes": [
                {"id": "dockerfile", "label": "Dockerfile", "sublabel": "alpine + USER", "x": 85, "y": 95, "command": "dockerfile set",
                 "normal": "Fija versión base ligera, usa `COPY --chown` y ejecuta con usuario sin privilegios.",
                 "failureTitle": "FROM node:latest + root", "failure": "Builds irreproducibles y escape de privilegios si comprometen la app.", "cascade": ["image", "runtime"]},
                {"id": "image", "label": "Imagen OCI", "sublabel": "Capas inmutables", "x": 255, "y": 95, "command": "docker build -t ... .",
                 "normal": "Artefacto inmutable con digest SHA-256 listo para correr idéntico en cualquier host.",
                 "failureTitle": "Sin .dockerignore (.env dentro)", "failure": "Empaquetas `.git` y secretos dentro de la imagen distribuible.", "cascade": ["runtime"]},
                {"id": "network", "label": "Red Bridge", "sublabel": "DNS interno", "x": 425, "y": 95, "command": "docker network create",
                 "normal": "Permite que `api` y `db` resuelvan sus nombres sin exponer puertos al host.",
                 "failureTitle": "Contenedores aislados en red default", "failure": "Los servicios no se ven por nombre y fallan al comunicarse.", "cascade": ["runtime"]},
                {"id": "runtime", "label": "Contenedor", "sublabel": "Logs & Health", "x": 585, "y": 95, "command": "docker run / logs",
                 "normal": "Proceso aislado compartiendo el kernel del host con logs en stdout.",
                 "failureTitle": "Sin volumen persistente", "failure": "Al recrear el contenedor se borran los datos de la aplicación.", "cascade": []},
            ],
            "edges": [["dockerfile", "image"], ["image", "runtime"], ["network", "runtime"]],
        },
        "builder": {
            "prompt": "Ordena un Dockerfile optimizado y seguro para aprovechar caché y mínimo privilegio:",
            "blocks": [
                {"id": "b1", "code": "FROM node:20-alpine"},
                {"id": "b2", "code": "COPY --chown=node:node package*.json ./ && RUN npm ci"},
                {"id": "b3", "code": "COPY --chown=node:node . ."},
                {"id": "b4", "code": "USER node && CMD [\"node\", \"server.js\"]"},
            ],
            "distractors": [{"id": "d1", "code": "USER root && FROM node:latest"}],
            "expectedOrder": ["b1", "b2", "b3", "b4"],
            "explain": "Base versionada ligera → dependencias cacheadas → código con dueño no-root → ejecución como `node`.",
        },
        "quickCommands": ["docker build -t api:1.0 .", "docker ps", "docker network create app-net", "docker logs api"],
        "editorPreset": {
            "type": "dockerfile",
            "label": "Dockerfile",
            "template": "FROM node:20-alpine\nWORKDIR /app\nCOPY --chown=node:node package.json .\nRUN npm install --omit=dev\nCOPY --chown=node:node . .\nUSER node\nEXPOSE 3000\nCMD [\"node\", \"server.js\"]\n",
        },
        "milestone": ("Empaquetar app en contenedor Docker no-root y red privada", "Dockerfile seguro + imagen api:1.0"),
    },
    "07": {
        "analogy": {
            "title": "Analogía 3D: El Director de Orquesta",
            "subtitle": "Cómo un estado deseado en YAML mantiene vivos tus Pods sin intervención manual.",
            "steps": [
                {"id": "pod", "label": "1. El Músico (Pod)", "actionLabel": "Encapsular contenedor en Pod", "zone": "mesa",
                 "analogyText": "Un Pod envuelve uno o más contenedores con red compartida. Si muere, nadie llora: nace otro.", "gitTerm": "Pod (`kubectl get pods`)"},
                {"id": "deploy", "label": "2. Partitura (Deployment)", "actionLabel": "Declarar 3 réplicas y sondas", "zone": "bandeja",
                 "analogyText": "Tú declaras «quiero 3 músicos siempre listos» con pruebas médicas (probes) antes de darles tráfico.", "gitTerm": "Deployment + ReadinessProbe"},
                {"id": "svc", "label": "3. Ventanilla fija (Service)", "actionLabel": "Enrutar por selector de labels", "zone": "boveda",
                 "analogyText": "Aunque los Pods cambien de IP al reiniciar, el Service ofrece un nombre estable.", "gitTerm": "Service (`selector` → `targetPort`)"},
                {"id": "rollout", "label": "4. Cambio sin corte (Rollout)", "actionLabel": "Actualizar versión gradualmente", "zone": "rama",
                 "analogyText": "Reemplazas músicos uno por uno: si el nuevo desafina, detienes el cambio antes de romper la obra.", "gitTerm": "`kubectl rollout status`"},
            ],
        },
        "diagram": {
            "title": "Bucle de reconciliación de Kubernetes",
            "subtitle": "Inspecciona cómo el API Server, Deployment, Pods y Service cooperan para auto-sanar el clúster.",
            "nodes": [
                {"id": "api", "label": "API Server", "sublabel": "YAML declarativo", "x": 85, "y": 95, "command": "kubectl apply -f",
                 "normal": "Valida manifiestos YAML y guarda el estado deseado en etcd.",
                 "failureTitle": "YAML mal indentado o sin recursos", "failure": "El clúster rechaza el manifiesto o ubica pods sin límites de memoria.", "cascade": ["deploy", "pods"]},
                {"id": "deploy", "label": "Deployment", "sublabel": "Replicas & Probes", "x": 255, "y": 95, "command": "kubectl rollout status",
                 "normal": "Orquesta ReplicaSets, actualizaciones progresivas y rollbacks seguros.",
                 "failureTitle": "Memory limit muy bajo (OOMKilled)", "failure": "El kernel mata el contenedor en bucle (`CrashLoopBackOff`).", "cascade": ["pods", "service"]},
                {"id": "pods", "label": "Pods", "sublabel": "Running / Ready", "x": 425, "y": 95, "command": "kubectl get pods",
                 "normal": "Ejecutan la carga de trabajo y reportan salud con `readinessProbe`.",
                 "failureTitle": "Tag de imagen inexistente", "failure": "El Pod queda atrapado en `ImagePullBackOff` y nunca recibe tráfico.", "cascade": ["service"]},
                {"id": "service", "label": "Service", "sublabel": "Selector + Puerto", "x": 585, "y": 95, "command": "kubectl get services",
                 "normal": "Balancea peticiones solo hacia Pods que pasaron `readinessProbe`.",
                 "failureTitle": "Selector no coincide con labels del Pod", "failure": "El Service no tiene endpoints y todo tráfico responde error de conexión.", "cascade": []},
            ],
            "edges": [["api", "deploy"], ["deploy", "pods"], ["pods", "service"]],
        },
        "builder": {
            "prompt": "Ordena la secuencia correcta para desplegar y verificar una actualización en Kubernetes:",
            "blocks": [
                {"id": "b1", "code": "Definir requests/limits y readinessProbe en deployment.yaml"},
                {"id": "b2", "code": "kubectl apply -f deployment.yaml"},
                {"id": "b3", "code": "kubectl get pods (verificar Running / Ready)"},
                {"id": "b4", "code": "kubectl rollout status deployment/api"},
            ],
            "distractors": [{"id": "d1", "code": "Ejecutar kubectl run ad-hoc sin YAML versionado"}],
            "expectedOrder": ["b1", "b2", "b3", "b4"],
            "explain": "Manifiesto declarativo con recursos y sondas → apply → comprobar pods → verificar rollout.",
        },
        "quickCommands": ["kubectl get deployments", "kubectl get pods", "kubectl apply -f deployment.yaml", "kubectl rollout status deployment/api"],
        "editorPreset": {
            "type": "manifest",
            "path": "deployment.yaml",
            "label": "deployment.yaml",
            "template": "apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: api\nspec:\n  replicas: 2\n  selector:\n    matchLabels:\n      app: api\n  template:\n    metadata:\n      labels:\n        app: api\n    spec:\n      containers:\n        - name: api\n          image: api:1.0\n          resources:\n            requests:\n              memory: 128Mi\n            limits:\n              memory: 256Mi\n          readinessProbe:\n            httpGet:\n              path: /health\n              port: 3000\n",
        },
        "milestone": ("Orquestar réplicas Ready y Service en Kubernetes", "deployment.yaml + service.yaml"),
    },
    "08": {
        "analogy": {
            "title": "Analogía 3D: Planos de Arquitectura vs Obra",
            "subtitle": "Entiende código declarativo, archivo de estado (state), drift y destrucción limpia.",
            "steps": [
                {"id": "hcl", "label": "1. El Plano (HCL)", "actionLabel": "Validar sintaxis y grafo", "zone": "mesa",
                 "analogyText": "Describes qué edificio quieres (red + subred + servidor), no los clics manuales para levantarlo.", "gitTerm": "HCL (`terraform validate`)"},
                {"id": "plan", "label": "2. Presupuesto antes de construir", "actionLabel": "Revisar el diff del plan", "zone": "bandeja",
                 "analogyText": "Nunca firmas una obra sin leer qué paredes se construyen y cuáles se derriban.", "gitTerm": "`terraform plan`"},
                {"id": "drift", "label": "3. Detectar cambios a mano", "actionLabel": "Reconciliar estado real", "zone": "boveda",
                 "analogyText": "Si alguien pintó una pared a escondidas en consola (`drift`), el plano lo detecta y lo corrige.", "gitTerm": "State & Drift (`terraform apply`)"},
                {"id": "destroy", "label": "4. Desmontaje quirúrgico", "actionLabel": "Destruir solo el entorno sandbox", "zone": "rama",
                 "analogyText": "La infraestructura es efímera («ganado, no mascotas»): destruyes el lab sin tocar la base productiva.", "gitTerm": "`terraform destroy -target=...`"},
            ],
        },
        "diagram": {
            "title": "Ciclo Terraform: Código → State → Plan → Apply",
            "subtitle": "Haz clic en cada fase y simula aplicar sin plan o perder el state remoto.",
            "nodes": [
                {"id": "code", "label": "Código HCL", "sublabel": "fmt + validate", "x": 85, "y": 95, "command": "terraform validate",
                 "normal": "Declara recursos, variables y dependencias (`depends_on`) versionadas en Git.",
                 "failureTitle": "Secretos o dependencias circulares", "failure": "El grafo de recursos no resuelve o filtra credenciales en el repositorio.", "cascade": ["plan", "apply"]},
                {"id": "state", "label": "State Remoto", "sublabel": "Locking + Mapa", "x": 255, "y": 95, "command": "Drift check",
                 "normal": "Mantiene el inventario real de recursos con bloqueo concurrente.",
                 "failureTitle": "State subido a Git o sin locking", "failure": "Dos ingenieros aplican a la vez y corrompen el entorno productivo.", "cascade": ["plan", "apply"]},
                {"id": "plan", "label": "Terraform Plan", "sublabel": "+ / ~ / - diff", "x": 425, "y": 95, "command": "terraform plan",
                 "normal": "Calcula el diff exacto y evidencia cualquier drift manual antes de mutar nada.",
                 "failureTitle": "Apply a ciegas sin revisar plan", "failure": "Un cambio de nombre destruye y recrea la base de datos de producción.", "cascade": ["apply"]},
                {"id": "apply", "label": "Apply / Destroy", "sublabel": "Orden topológico", "x": 585, "y": 95, "command": "terraform apply",
                 "normal": "Crea o elimina recursos respetando el grafo de dependencias.",
                 "failureTitle": "Destroy global por error de target", "failure": "Sin `-target` o separación de ambientes, borras recursos críticos.", "cascade": []},
            ],
            "edges": [["code", "plan"], ["state", "plan"], ["plan", "apply"]],
        },
        "builder": {
            "prompt": "Ordena el flujo seguro de Terraform antes de tocar infraestructura real:",
            "blocks": [
                {"id": "b1", "code": "terraform fmt && terraform validate"},
                {"id": "b2", "code": "terraform plan (inspeccionar adiciones y destrucciones)"},
                {"id": "b3", "code": "terraform apply (aplicar solo el plan revisado)"},
                {"id": "b4", "code": "terraform destroy -target=instance.sandbox"},
            ],
            "distractors": [{"id": "d1", "code": "Subir terraform.tfstate al repositorio público"}],
            "expectedOrder": ["b1", "b2", "b3", "b4"],
            "explain": "Validar sintaxis y grafo → revisar plan completo → aplicar → destruir solo el target deseado.",
        },
        "quickCommands": ["terraform fmt", "terraform validate", "terraform plan", "terraform apply"],
        "editorPreset": {
            "type": "config",
            "label": "main.tf (HCL)",
            "template": "resource \"web_pool\" \"primary\" {\n  replicas = 2\n  region = \"us-west-2\"\n}\n",
        },
        "milestone": ("Provisionar infraestructura reproducible con plan y destroy limpio", "infra/main.tf validado"),
    },
    "09": {
        "analogy": {
            "title": "Analogía 3D: La Línea de Ensamblaje con Escáneres",
            "subtitle": "Un solo artefacto verificado viaja desde el push hasta producción sin reconstruirse a mano.",
            "steps": [
                {"id": "lint", "label": "1. Inspección visual (Lint)", "actionLabel": "Fallar rápido en formato", "zone": "mesa",
                 "analogyText": "Detectas errores de sintaxis en 5 segundos antes de gastar minutos compilando.", "gitTerm": "Stage `lint`"},
                {"id": "build", "label": "2. Empaque único (Build)", "actionLabel": "Construir artefacto inmutable", "zone": "bandeja",
                 "analogyText": "Construyes la caja una sola vez; staging y producción recibirán exactamente esa misma caja.", "gitTerm": "Stage `build` + caché"},
                {"id": "test", "label": "3. Pruebas de calidad (Test)", "actionLabel": "Bloquear si caen los tests", "zone": "boveda",
                 "analogyText": "Si falla un freno en la prueba automática, la cinta se detiene antes de salir a la calle.", "gitTerm": "Stage `test` (`needs: [build]`)"},
                {"id": "deploy", "label": "4. Entrega condicionada (Deploy)", "actionLabel": "Desplegar solo desde main con secretos", "zone": "rama",
                 "analogyText": "Las ramas experimentales nunca tocan producción; solo `main` con token seguro entra al envío.", "gitTerm": "Deploy `if: branch == main`"},
            ],
        },
        "diagram": {
            "title": "Pipeline CI/CD: Lint → Build → Test → Deploy",
            "subtitle": "Simula un fallo en secretos o condiciones de rama para proteger producción.",
            "nodes": [
                {"id": "lint", "label": "Lint", "sublabel": "Feedback rápido", "x": 85, "y": 95, "command": "pipeline validate",
                 "normal": "Valida estilo, YAML y reglas estáticas al instante en cada push o PR.",
                 "failureTitle": "Sin lint ni validación YAML", "failure": "Errores triviales consumen tiempo de build y bloquean la cola de CI.", "cascade": ["build", "test", "deploy"]},
                {"id": "build", "label": "Build + Caché", "sublabel": "Artefacto único", "x": 255, "y": 95, "command": "needs: [lint]",
                 "normal": "Compila o empaqueta con caché segura reutilizable entre etapas.",
                 "failureTitle": "Reconstruir distinto en producción", "failure": "Despliegas código diferente al que pasó las pruebas en staging.", "cascade": ["test", "deploy"]},
                {"id": "test", "label": "Test Gate", "sublabel": "Pruebas auto", "x": 425, "y": 95, "command": "needs: [build]",
                 "normal": "Ejecuta suite automática y bloquea promoción ante cualquier fallo.",
                 "failureTitle": "Tests ignorados o flaky", "failure": "El equipo ignora alertas rojas y bugs graves llegan a usuarios.", "cascade": ["deploy"]},
                {"id": "deploy", "label": "Deploy Seguro", "sublabel": "main + secrets.*", "x": 585, "y": 95, "command": "pipeline run push main",
                 "normal": "Solo corre en `main` inyectando secretos desde el almacén cifrado del CI.",
                 "failureTitle": "Deploy desde rama feature o token literal", "failure": "Código sin revisar pisa producción o filtra llaves en logs.", "cascade": []},
            ],
            "edges": [["lint", "build"], ["build", "test"], ["test", "deploy"]],
        },
        "builder": {
            "prompt": "Ordena la cadena de entrega continua respetando dependencias y seguridad:",
            "blocks": [
                {"id": "b1", "code": "lint (formato y sintaxis rápida)"},
                {"id": "b2", "code": "build (generar artefacto único con caché)"},
                {"id": "b3", "code": "test (validar artefacto antes de publicar)"},
                {"id": "b4", "code": "deploy (solo branch main usando secrets.DEPLOY_TOKEN)"},
            ],
            "distractors": [{"id": "d1", "code": "deploy antes de test con token hardcodeado"}],
            "expectedOrder": ["b1", "b2", "b3", "b4"],
            "explain": "Cada stage depende del anterior y `deploy` exige rama protegida más secretos cifrados.",
        },
        "quickCommands": ["pipeline validate", "pipeline run push feature", "pipeline run push main"],
        "editorPreset": {
            "type": "workflow",
            "label": "ci.yml",
            "template": "name: release\non:\n  push:\n    branches: [main]\nstages: [lint, build, test, deploy]\njobs:\n  lint:\n    steps:\n      - run: npm run lint\n  build:\n    needs: [lint]\n    cache: true\n    steps:\n      - run: npm run build\n  test:\n    needs: [build]\n    steps:\n      - run: npm test\n  deploy:\n    needs: [test]\n    if: branch == main\n    env:\n      TOKEN: ${{ secrets.DEPLOY_TOKEN }}\n    steps:\n      - run: ./deploy.sh\n",
        },
        "milestone": ("Automatizar pipeline lint → build → test → deploy seguro", ".github/workflows/ci.yml"),
    },
    "10": {
        "analogy": {
            "title": "Analogía 3D: El Tablero de Cabina de Vuelo",
            "subtitle": "Correlaciona Métricas (qué falla), Logs (por qué) y Trazas (dónde se atascó).",
            "steps": [
                {"id": "metrics", "label": "1. Medidores (Métricas)", "actionLabel": "Detectar pico de latencia p99", "zone": "mesa",
                 "analogyText": "El velocímetro sube a rojo: sabes que el motor va lento aunque aún no sabes la pieza exacta.", "gitTerm": "Prometheus · Métricas RED"},
                {"id": "logs", "label": "2. Caja negra (Logs)", "actionLabel": "Filtrar error `db_pool`", "zone": "bandeja",
                 "analogyText": "Buscas el mensaje exacto de la falla filtrando ruido para hallar la causa concreta.", "gitTerm": "`logs filter <texto>`"},
                {"id": "trace", "label": "3. Mapa de vuelo (Trazas)", "actionLabel": "Inspeccionar salto lento", "zone": "boveda",
                 "analogyText": "Sigues el recorrido completo de la petición entre microservicios hasta el cuello de botella.", "gitTerm": "OpenTelemetry (`trace inspect`)"},
                {"id": "alert", "label": "4. Alarma útil (SLO)", "actionLabel": "Calibrar umbral y resolver alerta", "zone": "rama",
                 "analogyText": "Ajustas la alarma al síntoma real de usuario para que el guardia actúe sin fatiga de alertas.", "gitTerm": "`alert set` / `alert resolve`"},
            ],
        },
        "diagram": {
            "title": "Los tres pilares de la observabilidad",
            "subtitle": "Conecta métricas, logs y trazas y simula volar a ciegas sin correlación.",
            "nodes": [
                {"id": "metrics", "label": "Métricas", "sublabel": "Prometheus / p99", "x": 85, "y": 95, "command": "metrics set ...",
                 "normal": "Series temporales ligeras para detectar síntomas (tasa, errores, duración).",
                 "failureTitle": "Alertar solo por CPU 70%", "failure": "Despiertas al equipo de madrugada mientras el usuario ni nota problemas.", "cascade": ["alerts"]},
                {"id": "logs", "label": "Logs JSON", "sublabel": "request_id", "x": 255, "y": 95, "command": "logs filter ...",
                 "normal": "Eventos estructurados correlacionables por `request_id` sin secretos.",
                 "failureTitle": "Logs planos o sin niveles", "failure": "Imposible encontrar la causa raíz entre millones de líneas.", "cascade": ["traces"]},
                {"id": "traces", "label": "Trazas OTel", "sublabel": "Spans entre apps", "x": 425, "y": 95, "command": "trace inspect ...",
                 "normal": "Muestra exactamente cuántos milisegundos consumió cada servicio en una petición.",
                 "failureTitle": "Sin propagación de traceparent", "failure": "Cada servicio parece sano aislado, pero el total tarda 3 segundos.", "cascade": ["alerts"]},
                {"id": "alerts", "label": "Alertas & SLO", "sublabel": "Runbook accionable", "x": 585, "y": 95, "command": "alert set / resolve",
                 "normal": "Dispara avisos claros vinculados a runbooks cuando peligra el SLO.",
                 "failureTitle": "Fatiga de alertas", "failure": "Nadie confía en el canal de incidentes y las caídas reales pasan desapercibidas.", "cascade": []},
            ],
            "edges": [["metrics", "alerts"], ["logs", "traces"], ["traces", "alerts"]],
        },
        "builder": {
            "prompt": "Ordena la secuencia correcta de investigación durante un incidente de latencia alta en producción:",
            "blocks": [
                {"id": "b1", "code": "Revisar métrica p99 para identificar el servicio afectado"},
                {"id": "b2", "code": "logs filter pool (buscar causa en eventos de error)"},
                {"id": "b3", "code": "trace inspect checkout (confirmar cuello de botella)"},
                {"id": "b4", "code": "Mitigar causa raíz, validar umbral y alert resolve"},
            ],
            "distractors": [{"id": "d1", "code": "Apagar la alerta sin investigar la latencia"}],
            "expectedOrder": ["b1", "b2", "b3", "b4"],
            "explain": "Correlacionar señal (métrica) → evidencia (logs/traza) → mitigación → cierre de alerta.",
        },
        "quickCommands": ["logs filter pool", "trace inspect checkout", "alert set api-latency 300", "metrics set checkout latency 180", "alert resolve api-latency"],
        "milestone": ("Instrumentar señales RED, logs y alerta accionable", "Dashboard + Runbook"),
    },
    "11": {
        "analogy": {
            "title": "Analogía 3D: El Campus Nube Multi-Zona",
            "subtitle": "Separa red pública de privada, otorga mínimo privilegio IAM y cuida el presupuesto.",
            "steps": [
                {"id": "net", "label": "1. Zona Privada vs Pública", "actionLabel": "Conectar subnets por gateway", "zone": "mesa",
                 "analogyText": "Solo la recepción da a la calle (subnet pública); las bases de datos duermen atrás (privada).", "gitTerm": "VPC (`topology connect`)"},
                {"id": "iam", "label": "2. Credencial mínima (IAM)", "actionLabel": "Revocar permisos excesivos", "zone": "bandeja",
                 "analogyText": "El jardinero no recibe llaves de la bóveda del banco; cada rol solo tiene lo indispensable.", "gitTerm": "IAM (`iam revoke` / `grant`)"},
                {"id": "sla", "label": "3. Redundancia multi-zona", "actionLabel": "Asegurar SLA con 2 zonas", "zone": "boveda",
                 "analogyText": "Si falla la luz en un edificio, el edificio vecino asume el tráfico sin caer el servicio.", "gitTerm": "Multi-AZ (`sla set`)"},
                {"id": "cost", "label": "4. Apagar luces ociosas", "actionLabel": "Optimizar costo sin romper SLA", "zone": "rama",
                 "analogyText": "Redimensionas máquinas sobredimensionadas y destruyes labs olvidados.", "gitTerm": "FinOps (`cost optimize`)"},
            ],
        },
        "diagram": {
            "title": "Arquitectura Cloud Segura: Red + IAM + SLA + Costo",
            "subtitle": "Haz clic en cada pilar cloud y simula qué ocurre al usar cuenta root o exponer subnets.",
            "nodes": [
                {"id": "iam", "label": "Identidad IAM", "sublabel": "Least privilege", "x": 85, "y": 95, "command": "iam grant / revoke",
                 "normal": "Controla quién hace qué sobre cada recurso con MFA y roles acotados.",
                 "failureTitle": "Política `*:*` en producción", "failure": "Una sola llave filtrada permite borrar toda la cuenta y datos.", "cascade": ["vpc", "compute"]},
                {"id": "vpc", "label": "Red VPC", "sublabel": "Public / Private", "x": 255, "y": 95, "command": "topology connect ...",
                 "normal": "Aísla cargas internas en subnets privadas detrás de balanceadores.",
                 "failureTitle": "Base de datos en subnet pública", "failure": "Exposición directa a internet y escaneos automáticos.", "cascade": ["compute"]},
                {"id": "compute", "label": "Multi-AZ", "sublabel": "IaaS / PaaS SLA", "x": 425, "y": 95, "command": "sla set 99.9 2",
                 "normal": "Distribuye instancias en al menos 2 zonas de disponibilidad.",
                 "failureTitle": "Zona única (Single Point of Failure)", "failure": "Cualquier fallo de centro de datos tumba toda la plataforma.", "cascade": ["finops"]},
                {"id": "finops", "label": "Costo / FinOps", "sublabel": "Presupuesto + Tags", "x": 585, "y": 95, "command": "cost optimize ...",
                 "normal": "Ajusta capacidad al uso real y activa alertas de gasto.",
                 "failureTitle": "Labs encendidos sin destroy", "failure": "Facturas sorpresa a fin de mes por recursos huérfanos.", "cascade": []},
            ],
            "edges": [["iam", "vpc"], ["vpc", "compute"], ["compute", "finops"]],
        },
        "builder": {
            "prompt": "Ordena los pasos para desplegar una carga cloud con seguridad y disponibilidad:",
            "blocks": [
                {"id": "b1", "code": "Revocar permisos excesivos y aplicar IAM mínimo"},
                {"id": "b2", "code": "Conectar subnet privada con gateway controlado"},
                {"id": "b3", "code": "Configurar redundancia multi-zona (2+ AZs)"},
                {"id": "b4", "code": "Optimizar tamaño de instancias y alertas de costo"},
            ],
            "distractors": [{"id": "d1", "code": "Operar a diario con cuenta root sin MFA"}],
            "expectedOrder": ["b1", "b2", "b3", "b4"],
            "explain": "Identidad segura → segmentación de red → alta disponibilidad → control de costos.",
        },
        "quickCommands": ["topology connect public-subnet private-subnet", "iam revoke dev admin", "iam grant deploy read-only", "sla set 99.9 2", "cost optimize web-tier"],
        "milestone": ("Diseñar topología Cloud segura, multi-AZ y optimizada en costo", "Arquitectura VPC + IAM"),
    },
    "12": {
        "analogy": {
            "title": "Analogía 3D: El Taller con Flujo Kanban",
            "subtitle": "Limitar trabajo en curso (WIP), revisar PRs y hacer postmortems sin culpas.",
            "steps": [
                {"id": "wip", "label": "1. Límite de mesas (WIP)", "actionLabel": "Priorizar y destrabar tablero", "zone": "mesa",
                 "analogyText": "Empezar 10 tareas a la vez no termina ninguna; limitar WIP acelera las entregas reales.", "gitTerm": "Kanban WIP (`kanban move`)"},
                {"id": "dod", "label": "2. Sello de calidad (DoD)", "actionLabel": "Aprobar checks y revisión", "zone": "bandeja",
                 "analogyText": "Una pieza no está terminada cuando sale de tu escritorio, sino al pasar pruebas y revisión.", "gitTerm": "Definition of Done (`pr checks`)"},
                {"id": "post", "label": "3. Autopsia sin culpas", "actionLabel": "Documentar timeline y acciones", "zone": "boveda",
                 "analogyText": "Si falla un vuelo, investigas qué falló en el sistema para arreglarlo, no buscas un chivo expiatorio.", "gitTerm": "Postmortem blameless"},
                {"id": "dora", "label": "4. Pulso del equipo (DORA)", "actionLabel": "Medir frecuencia y recuperación", "zone": "rama",
                 "analogyText": "Mides qué tan rápido entregas valor y qué tan rápido te recuperas si algo se rompe.", "gitTerm": "Métricas DORA (`dora set`)"},
            ],
        },
        "diagram": {
            "title": "Flujo de entrega ágil y mejora continua",
            "subtitle": "Explora cómo Backlog, Kanban WIP, PR Gate y Postmortem sostienen métricas DORA sanas.",
            "nodes": [
                {"id": "backlog", "label": "Backlog", "sublabel": "Prioridad clara", "x": 85, "y": 95, "command": "backlog prioritize",
                 "normal": "Ordena historias con criterios de aceptación comprobables.",
                 "failureTitle": "Todo marcado como P0", "failure": "El equipo cambia de contexto cada hora y nada llega a producción.", "cascade": ["kanban", "pr"]},
                {"id": "kanban", "label": "Tablero WIP", "sublabel": "Límite en progreso", "x": 255, "y": 95, "command": "kanban move ...",
                 "normal": "Mantiene el trabajo en curso acotado para reducir tiempos de espera.",
                 "failureTitle": "Cuello de botella invisible", "failure": "20 tickets atrapados en revisión mientras se siguen abriendo nuevos.", "cascade": ["pr"]},
                {"id": "pr", "label": "PR + DoD", "sublabel": "Checks + Review", "x": 425, "y": 95, "command": "pr checks / approve",
                 "normal": "Combina pruebas automáticas en CI con revisión humana constructiva.",
                 "failureTitle": "Merge sin checks ni review", "failure": "La calidad deja de estar integrada y las regresiones suben.", "cascade": ["dora"]},
                {"id": "dora", "label": "Postmortem & DORA", "sublabel": "MTTR · Lead time", "x": 585, "y": 95, "command": "postmortem / dora",
                 "normal": "Aprende de incidentes con acciones concretas y mide desempeño real.",
                 "failureTitle": "Cultura de culpa", "failure": "La gente oculta errores por miedo y el sistema nunca mejora.", "cascade": []},
            ],
            "edges": [["backlog", "kanban"], ["kanban", "pr"], ["pr", "dora"]],
        },
        "builder": {
            "prompt": "Ordena el ciclo correcto para llevar una historia hasta producción con calidad integrada:",
            "blocks": [
                {"id": "b1", "code": "backlog prioritize + mover tarjeta respetando WIP"},
                {"id": "b2", "code": "pr checks (ejecutar pruebas automáticas de CI)"},
                {"id": "b3", "code": "review approve (validación de par)"},
                {"id": "b4", "code": "pr merge (cerrar con Definition of Done)"},
            ],
            "distractors": [{"id": "d1", "code": "pr merge ignorando checks fallidos"}],
            "expectedOrder": ["b1", "b2", "b3", "b4"],
            "explain": "Prioridad y flujo controlado → pruebas verdes → revisión → integración.",
        },
        "quickCommands": ["backlog prioritize API-42 1", "kanban move API-42 in-progress", "pr checks PR-12 pass", "review approve PR-12", "pr merge PR-12"],
        "milestone": ("Operar flujo PR, límite WIP y postmortem blameless", "Tablero Kanban + Postmortem"),
    },
    "13": {
        "analogy": {
            "title": "Analogía 3D: La Aduana de Seguridad Continua",
            "subtitle": "Integra controles tempranos (Shift-Left) sin paralizar al equipo.",
            "steps": [
                {"id": "secrets", "label": "1. Detector de llaves (Secret Scan)", "actionLabel": "Escanear y revocar secretos", "zone": "mesa",
                 "analogyText": "Detectas una llave olvidada antes de enviarla al repositorio público y la rotas de raíz.", "gitTerm": "`secret scan` & `remove`"},
                {"id": "sast", "label": "2. Rayos X al código (SAST)", "actionLabel": "Corregir código en reposo", "zone": "bandeja",
                 "analogyText": "Revisas los planos buscando fallas estructurales antes de abrir el edificio.", "gitTerm": "SAST (`sast scan` / `fix`)"},
                {"id": "dast", "label": "3. Prueba en vivo (DAST)", "actionLabel": "Probar app en ejecución", "zone": "boveda",
                 "analogyText": "Pruebas cerraduras y alarmas con el sistema encendido en staging.", "gitTerm": "DAST (`dast scan` / `fix`)"},
                {"id": "policy", "label": "4. Sello y Política (Policy as Code)", "actionLabel": "Exigir firma y mínimo privilegio", "zone": "rama",
                 "analogyText": "Ningún paquete sin firma verificada ni permiso excesivo entra al clúster.", "gitTerm": "`policy set` + `policy check`"},
            ],
        },
        "diagram": {
            "title": "Aduana DevSecOps: Secretos → SAST → DAST → Policy",
            "subtitle": "Simula saltar la auditoría de secretos o permitir contenedores privilegiados.",
            "nodes": [
                {"id": "secrets", "label": "Secret Scan", "sublabel": "Cero llaves en Git", "x": 85, "y": 95, "command": "secret scan / remove",
                 "normal": "Bloquea credenciales antes del merge y exige rotación inmediata.",
                 "failureTitle": "Llave AWS activa en commit", "failure": "Bots escanean repositorios en segundos y secuestran cuentas cloud.", "cascade": ["sast", "policy"]},
                {"id": "sast", "label": "SAST & SCA", "sublabel": "Código + Deps", "x": 255, "y": 95, "command": "sast scan / fix",
                 "normal": "Analiza código estático y dependencias (SBOM) en cada PR.",
                 "failureTitle": "SQL Injection o CVE crítico", "failure": "Vulnerabilidades conocidas llegan directo a producción.", "cascade": ["dast", "policy"]},
                {"id": "dast", "label": "DAST", "sublabel": "App corriendo", "x": 425, "y": 95, "command": "dast scan / fix",
                 "normal": "Valida cabeceras, autenticación y rutas en un entorno en ejecución.",
                 "failureTitle": "XSS o fallo de auth en runtime", "failure": "Bug invisible en análisis estático explotable en navegador.", "cascade": ["policy"]},
                {"id": "policy", "label": "Policy Gate", "sublabel": "Firma + No-Root", "x": 585, "y": 95, "command": "policy set / check",
                 "normal": "Verifica artefacto firmado, licencias aprobadas y mínimo privilegio.",
                 "failureTitle": "Contenedor privileged: true", "failure": "Compromiso del contenedor escala a control total del nodo.", "cascade": []},
            ],
            "edges": [["secrets", "sast"], ["sast", "dast"], ["dast", "policy"]],
        },
        "builder": {
            "prompt": "Ordena la auditoría DevSecOps antes de liberar una versión a producción:",
            "blocks": [
                {"id": "b1", "code": "secret scan & remove (cero credenciales en repo)"},
                {"id": "b2", "code": "sast fix & sast scan (limpiar código en reposo)"},
                {"id": "b3", "code": "dast fix & dast scan (validar app en staging)"},
                {"id": "b4", "code": "policy set artifact signed && policy check"},
            ],
            "distractors": [{"id": "d1", "code": "Desactivar escáneres para acelerar el viernes"}],
            "expectedOrder": ["b1", "b2", "b3", "b4"],
            "explain": "Secretos → análisis estático (SAST) → análisis dinámico (DAST) → compuerta de políticas.",
        },
        "quickCommands": ["secret scan", "secret remove API_KEY", "sast scan", "dast scan", "policy check"],
        "milestone": ("Cerrar auditoría DevSecOps con 0 secretos, SAST/DAST limpio y Policy Gate", "Sistema blindado 100%"),
    },
}


def make_glossary(week: dict) -> dict[str, str]:
    glossary = {}
    story = DOMAIN_STORIES.get(week["id"], {})
    for term, defn in story.get("glossaryExtra", {}).items():
        glossary[term] = defn
    for title, desc in week["shorts"]:
        glossary[title] = desc
    for q, a in week["flash"]:
        key = q.replace("¿", "").replace("?", "").strip()
        if len(key) < 36:
            glossary[key] = a
    return glossary


def build_chapter(week: dict) -> dict:
    wid = week["id"]
    lab_id, slug, short_title = LAB_META[wid]
    pack = DOMAIN_PACKS[wid]
    story = DOMAIN_STORIES[wid]
    rub_c, rub_d, rub_s = week["rubric"]
    q0 = week["quiz"][0]
    q1 = week["quiz"][1]
    q2 = week["quiz"][2] if len(week["quiz"]) > 2 else week["quiz"][0]

    lessons = [
        {
            "id": f"{wid}-modelo-mental",
            "title": "Modelo mental y analogía animada",
            "duration": "3 min",
            "summary": week["goal"],
            "stage": {
                "kind": "visual-analogy",
                "visualTheme": story["visualTheme"],
                "title": pack["analogy"]["title"],
                "subtitle": pack["analogy"]["subtitle"],
                "steps": pack["analogy"]["steps"],
            },
            "standard": {
                "blocks": [
                    {"type": "callout", "title": "De un vistazo", "text": story["storyLead"]},
                    {"type": "p", "text": week["why"]},
                    {"type": "ul", "items": [f"**{t}**: {b}" for t, b in week["shorts"]]},
                ],
            },
            "hacker": {
                "blocks": [
                    {"type": "p", "text": week["why"]},
                    {"type": "callout", "title": "Criterios de ingeniería (Rúbrica)", "text": f"Correctitud: {rub_c} · Diseño: {rub_d} · Estilo: {rub_s}"},
                ],
            },
            "checkpoint": {
                "kind": "single-choice",
                "prompt": q0[0],
                "hint": story["hints"]["q0"],
                "options": q0[1],
                "answer": q0[2],
                "explain": q0[3],
            },
        },
        {
            "id": f"{wid}-arquitectura",
            "title": "Arquitectura interactiva y fallos en cadena",
            "duration": "4 min",
            "summary": "Explora cada componente del sistema y simula qué pasa cuando un nodo falla.",
            "stage": {
                "kind": "arch-diagram",
                "title": pack["diagram"]["title"],
                "subtitle": pack["diagram"]["subtitle"],
                "nodes": pack["diagram"]["nodes"],
                "edges": pack["diagram"]["edges"],
            },
            "standard": {
                "blocks": [
                    {"type": "p", "text": "Observa los datos viajando en tiempo real entre las cajas del diagrama. Haz clic en cualquiera y pulsa «Simular fallo aquí» para comprobar cómo se corta o propaga el flujo."},
                    {"type": "ul", "items": week["walkthrough"]},
                ],
            },
            "hacker": {
                "blocks": [
                    {"type": "p", "text": "Analiza los puntos únicos de fallo y la propagación entre capas antes de entrar al simulador 3D."},
                    {"type": "ul", "items": [f"**{t}**: {b}" for t, b in week["pset_hack"]]},
                ],
            },
            "checkpoint": {
                "kind": "block-builder",
                "hint": story["hints"]["builder"],
                **pack["builder"],
            },
        },
        {
            "id": f"{wid}-mision-3d",
            "title": f"Misión 3D en vivo: {short_title}",
            "duration": "5 min",
            "summary": "Opera la consola conectada a la escena 3D WebGL del capítulo y observa cómo cobra vida con cada acción.",
            "stage": {
                "kind": "mission-3d",
                "labId": lab_id,
                "sceneKind": lab_id,
                "title": f"Escenario 3D · {short_title}",
                "subtitle": "Escribe comandos reales, usa chips rápidos o prueba un paso guiado con Bit para ver mutar el mundo 3D al instante.",
                "quickCommands": pack["quickCommands"],
                "guidedSteps": story["guidedSteps"],
                **({"editorPreset": pack["editorPreset"]} if "editorPreset" in pack else {}),
            },
            "standard": {
                "blocks": [
                    {"type": "p", "text": "La escena 3D de la derecha refleja en vivo todo lo que haces. Puedes escribir comandos con `Tab`, tocar los chips rápidos o usar **«Paso guiado con Bit»** para probar paso a paso."},
                    {"type": "callout", "title": "Objetivos de práctica", "text": " · ".join(t for t, _ in week["pset_std"])},
                ],
            },
            "hacker": {
                "blocks": [
                    {"type": "p", "text": "Modo Hacker activo: las pistas y los atajos de comando están ocultos. Resuelve las 3 misiones dentro del **SLA simulado de 5:00**."},
                    {"type": "callout", "title": "Exigencia de calidad", "text": f"{rub_c} {rub_d}"},
                ],
            },
            "checkpoint": {
                "kind": "single-choice",
                "prompt": q1[0],
                "hint": story["hints"]["q1"],
                "options": q1[1],
                "answer": q1[2],
                "explain": q1[3],
            },
        },
        {
            "id": f"{wid}-proyecto-vivo",
            "title": "Proyecto Integrador Vivo + Consolidación",
            "duration": "4 min",
            "summary": "Conecta este capítulo con la evolución del sistema vivo `status-board-devops`.",
            "stage": {
                "kind": "live-project",
                "title": f"Proyecto Integrador Vivo · Hito {wid}",
                "subtitle": "Tu sistema continúa creciendo capítulo a capítulo sobre la base construida anteriormente.",
            },
            "standard": {
                "blocks": [
                    {"type": "p", "text": f"Al completar las misiones de **{short_title}**, tu sistema `status-board-devops` suma el artefacto: `{pack['milestone'][1]}`."},
                    {"type": "ul", "items": [f"**{t}**: {b}" for t, b in week["pset_std"]]},
                ],
            },
            "hacker": {
                "blocks": [
                    {"type": "p", "text": f"Verifica que tu hito `{pack['milestone'][1]}` cumple los criterios de producción sin deuda técnica."},
                    {"type": "ul", "items": [f"**{t}**: {b}" for t, b in week["pset_hack"]]},
                ],
            },
            "checkpoint": {
                "kind": "single-choice",
                "prompt": q2[0],
                "hint": story["hints"]["q2"],
                "options": q2[1],
                "answer": q2[2],
                "explain": q2[3],
            },
        },
    ]

    chapter = {
        "schemaVersion": 1,
        "id": wid,
        "slug": slug,
        "labId": lab_id,
        "num": week["num"],
        "title": f"{week['title']}",
        "shortTitle": short_title,
        "hours": week["hours"],
        "skills": week["skills"],
        "goal": week["goal"],
        "why": week["why"],
        "rubric": {
            "correctness": rub_c,
            "design": rub_d,
            "style": rub_s,
        },
        "glossary": make_glossary(week),
        "liveProject": {
            "systemName": "status-board-devops",
            "chapterTitle": f"Hito {wid} · {short_title}",
            "summary": f"Evolución del sistema `status-board-devops` en el capítulo {wid}: {pack['milestone'][0]}.",
            "defaultRepoName": "status-board-devops",
            "chapterId": f"{wid}-{slug}",
            "labId": lab_id,
            "milestones": [
                {
                    "id": f"m-{wid}-main",
                    "label": pack["milestone"][0],
                    "source": f"lab:{wid}-{slug}",
                    "artifact": pack["milestone"][1],
                },
            ],
            "roadmapEvolution": [
                {"chapter": "01–03", "title": "Git, Código, Linux", "state": "done" if week["num"] > 3 else "active", "output": "Repo + Scripts + SO"},
                {"chapter": "04–06", "title": "Red, Proxy, Docker", "state": "done" if week["num"] > 6 else ("active" if week["num"] >= 4 else "upcoming"), "output": "TLS + Nginx + Contenedor"},
                {"chapter": "07–09", "title": "K8s, IaC, CI/CD", "state": "done" if week["num"] > 9 else ("active" if week["num"] >= 7 else "upcoming"), "output": "Clúster + Terraform + Pipeline"},
                {"chapter": "10–13", "title": "Obs, Cloud, Sec", "state": "active" if week["num"] >= 10 else "upcoming", "output": "Telemetría + VPC + DevSecOps"},
            ],
        },
        "lessons": lessons,
        "feynman": week["feynman"],
        "flash": [[q, a] for q, a in week["flash"]],
        "resources": [[t, u, k] for t, u, k in week["resources"]],
    }
    return validate_chapter_data(chapter, source=f"{wid}-{slug}.json")


def main() -> None:
    CHAPTERS_DIR.mkdir(parents=True, exist_ok=True)
    generated = []
    for week in WEEKS:
        if week["id"] == "01":
            continue
        _, slug, _ = LAB_META[week["id"]]
        out_path = CHAPTERS_DIR / f"{week['id']}-{slug}.json"
        data = build_chapter(week)
        out_path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        generated.append(out_path.name)
    print(f"Generated {len(generated)} chapters: {', '.join(generated)}")


if __name__ == "__main__":
    main()
