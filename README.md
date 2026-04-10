# Git Manage - Git Launcher

Aplicación de escritorio multiplataforma (Windows, macOS, Linux) para gestionar proyectos Git de forma rápida usando teclado. Un launcher flotante minimalista estilo Spotlight/Raycast para desarrolladores.

## 🎯 Características

- **Launcher flotante**: Se abre con Ctrl+Space, estilo Spotlight
- **Gestión de proyectos**: Registra y organiza tus repositorios Git
- **Navegación por teclado**: Flechas ↑ ↓, Enter, Escape
- **Comandos Git**: branches, checkout, status, commit, push
- **Persistencia**: SQLite para almacenar proyectos
- **Multiplataforma**: Windows, macOS, Linux
- **Diseño moderno**: Interfaz oscura con efectos de blur

## 🚀 Instalación y Ejecución

### Prerrequisitos
- Node.js 18 o superior
- npm o yarn
- Git instalado en el sistema

### Instalación
```bash
# Clonar el repositorio
git clone <repo-url>
cd git_manage

# Instalar dependencias
npm install

# Ejecutar en modo desarrollo
npm run dev

# Construir para producción
npm run build
```

### Ejecutar aplicación
```bash
# Modo desarrollo (con hot reload)
npm run dev

# Modo producción
npm start
```

## 🎮 Uso

### Atajo de teclado
- **Ctrl+Space**: Mostrar/ocultar la aplicación

### Comandos disponibles
- **add <nombre> <ruta>**: Agregar nuevo proyecto Git
- **projects**: Listar proyectos registrados
- **branches**: Ver ramas del proyecto activo
- **checkout <rama>**: Cambiar a otra rama
- **status**: Ver estado del repositorio
- **commit <mensaje>**: Hacer commit con mensaje
- **push**: Subir cambios al remoto

### Interfaz
1. Escribe comandos en el input principal
2. Navega con flechas ↑ ↓
3. Presiona Enter para ejecutar
4. Esc para limpiar/cancelar

## 🏗️ Arquitectura

### Estructura del proyecto
```
git_manage/
├── src/
│   ├── main/           # Proceso principal de Electron
│   │   ├── main.js     # Configuración de ventana y eventos
│   │   └── services/   # Servicios (base de datos, Git)
│   ├── preload/        # Preload script (puente seguro)
│   └── renderer/       # Aplicación React (UI)
├── public/             # Assets estáticos
├── index.html          # Punto de entrada HTML
└── package.json        # Dependencias y scripts
```

### Tecnologías
- **Electron**: Aplicación de escritorio
- **React**: Interfaz de usuario
- **SQLite (better-sqlite3)**: Base de datos local
- **simple-git**: Operaciones Git
- **framer-motion**: Animaciones
- **lucide-react**: Iconos

## 🔧 Configuración

### Variables de entorno
Crea un archivo `.env` en la raíz:
```env
NODE_ENV=development
```

### Base de datos
La base de datos SQLite se almacena en:
- **Windows**: `%APPDATA%/git-manage/git-manage.db`
- **macOS**: `~/Library/Application Support/git-manage/git-manage.db`
- **Linux**: `~/.config/git-manage/git-manage.db`

## 📦 Build para producción

### Crear ejecutables
```bash
# Para tu plataforma actual
npm run forge:package

# Para todas las plataformas
npm run forge:make
```

### Formatos soportados
- **Windows**: `.exe` (NSIS)
- **macOS**: `.dmg`, `.zip`
- **Linux**: `.AppImage`, `.deb`, `.rpm`

## 🧪 Desarrollo

### Scripts disponibles
```bash
npm run dev           # Desarrollo con hot reload
npm run build         # Build de React
npm run preview       # Preview de build
npm start            # Ejecutar aplicación Electron
npm run forge:start  # Ejecutar con Electron Forge
```

### Estructura de commits
- `feat`: Nueva funcionalidad
- `fix`: Corrección de bugs
- `docs`: Documentación
- `style`: Formato, estilo de código
- `refactor`: Refactorización
- `test`: Tests

## 🚧 Roadmap

### Fase 1 (MVP) ✅
- [x] Ventana flotante con atajo global
- [x] Input tipo launcher funcional
- [x] Persistencia de proyectos (SQLite)
- [x] Navegación por teclado
- [x] Comandos básicos Git

### Fase 2 (Próxima)
- [ ] Integración Git completa
- [ ] Búsqueda inteligente
- [ ] Temas (claro/oscuro)
- [ ] Atajos personalizables
- [ ] Plugins/extensions

### Fase 3 (Futuro)
- [ ] Integración con GitHub/GitLab
- [ ] IA para comandos naturales
- [ ] Sync entre dispositivos
- [ ] Marketplace de plugins

## 🤝 Contribución

1. Fork el repositorio
2. Crea una rama (`git checkout -b feature/nueva-funcionalidad`)
3. Commit tus cambios (`git commit -m 'feat: Agrega nueva funcionalidad'`)
4. Push a la rama (`git push origin feature/nueva-funcionalidad`)
5. Abre un Pull Request

## 📄 Licencia

MIT License - ver [LICENSE](LICENSE) para más detalles.

## 🙏 Créditos

Desarrollado con ❤️ por [Tu Nombre]

Iconos por [Lucide](https://lucide.dev)
Animaciones por [Framer Motion](https://www.framer.com/motion/)
Git operations por [simple-git](https://github.com/steveukx/git-js)

---

**Git Manage** - Tu launcher Git minimalista y rápido 🚀