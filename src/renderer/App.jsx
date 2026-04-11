import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Search, 
  GitBranch, 
  FolderOpen, 
  Check, 
  X, 
  ChevronRight,
  Terminal,
  Plus,
  Trash2,
  Settings,
  AlertCircle
} from 'lucide-react';
import GitConfigWizard from './components/GitConfigWizard';
import './App.css';

function App() {
  const [inputValue, setInputValue] = useState('');
  const [projects, setProjects] = useState([]);
  const [filteredProjects, setFilteredProjects] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [showAddProject, setShowAddProject] = useState(false);
  const [showConfigWizard, setShowConfigWizard] = useState(false);
  const [newProject, setNewProject] = useState({ name: '', path: '' });
  const [gitConfig, setGitConfig] = useState(null);
  
  const inputRef = useRef(null);

  // Cargar proyectos y verificar Git al iniciar
  useEffect(() => {
    loadProjects();
    checkGitConfig();
    
    // Escuchar evento para enfocar input
    window.electronAPI.onFocusInput(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.select();
      }
    });
    
    // Escuchar evento para verificar configuración Git
    window.electronAPI.onCheckGitConfig(() => {
      checkGitConfig();
    });
    
    return () => {
      window.electronAPI.removeFocusInputListener();
      window.electronAPI.removeCheckGitConfigListener();
    };
  }, []);

  // Filtrar proyectos según input
  useEffect(() => {
    if (!inputValue.trim()) {
      setFilteredProjects(projects.slice(0, 5));
      return;
    }
    
    const filtered = projects.filter(project =>
      project.name.toLowerCase().includes(inputValue.toLowerCase()) ||
      project.path.toLowerCase().includes(inputValue.toLowerCase())
    ).slice(0, 8);
    
    setFilteredProjects(filtered);
    setSelectedIndex(0);
  }, [inputValue, projects]);

  // Manejar teclado
  useEffect(() => {
    const handleKeyDown = (e) => {
      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex(prev => 
            prev < filteredProjects.length - 1 ? prev + 1 : prev
          );
          break;
          
        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex(prev => prev > 0 ? prev - 1 : prev);
          break;
          
        case 'Enter':
          e.preventDefault();
          if (filteredProjects[selectedIndex]) {
            handleProjectSelect(filteredProjects[selectedIndex]);
          } else if (inputValue.startsWith('add ')) {
            handleAddCommand();
          }
          break;
          
        case 'Escape':
          e.preventDefault();
          setInputValue('');
          break;
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [filteredProjects, selectedIndex, inputValue]);

  const loadProjects = async () => {
    try {
      const projectsList = await window.electronAPI.listProjects();
      setProjects(projectsList);
    } catch (error) {
      console.error('Error cargando proyectos:', error);
    } finally {
      setLoading(false);
    }
  };

  const checkGitConfig = async () => {
    try {
      const config = await window.electronAPI.checkGitConfig();
      setGitConfig(config);
      
      // Mostrar advertencia si Git no está configurado
      if (!config.git?.installed || !config.config?.configured) {
        setTimeout(() => {
          setMessage('⚠️ Git no está configurado. Usa "config" para configurarlo.');
        }, 1000);
      }
    } catch (error) {
      console.error('Error verificando configuración Git:', error);
    }
  };

  const handleProjectSelect = async (project) => {
    setMessage(`Proyecto seleccionado: ${project.name}`);
    
    // Aquí podríamos abrir el proyecto en el editor o terminal
    // Por ahora solo mostramos un mensaje
    setTimeout(() => setMessage(''), 3000);
    setInputValue('');
  };

  const handleAddCommand = async () => {
    const parts = inputValue.split(' ');
    if (parts.length < 3) {
      setMessage('Uso: add <nombre> <ruta>');
      return;
    }
    
    const name = parts[1];
    const path = parts.slice(2).join(' ');
    
    try {
      const result = await window.electronAPI.addProject({ name, path });
      if (result.success) {
        setMessage(`Proyecto "${name}" agregado`);
        loadProjects();
        setInputValue('');
      } else {
        setMessage(`Error: ${result.error}`);
      }
    } catch (error) {
      setMessage(`Error: ${error.message}`);
    }
  };

  const handleAddProject = async () => {
    if (!newProject.name || !newProject.path) {
      setMessage('Nombre y ruta son requeridos');
      return;
    }
    
    try {
      const result = await window.electronAPI.addProject(newProject);
      if (result.success) {
        setMessage(`Proyecto "${newProject.name}" agregado`);
        setNewProject({ name: '', path: '' });
        setShowAddProject(false);
        loadProjects();
      } else {
        setMessage(`Error: ${result.error}`);
      }
    } catch (error) {
      setMessage(`Error: ${error.message}`);
    }
  };

  const handleBrowsePath = async () => {
    try {
      const path = await window.electronAPI.openDirectoryDialog();
      if (path) {
        setNewProject(prev => ({ ...prev, path }));
      }
    } catch (error) {
      console.error('Error seleccionando directorio:', error);
    }
  };

  const handleRemoveProject = async (projectId) => {
    if (!confirm('¿Eliminar este proyecto?')) return;
    
    try {
      const result = await window.electronAPI.removeProject(projectId);
      if (result.success) {
        setMessage('Proyecto eliminado');
        loadProjects();
      }
    } catch (error) {
      setMessage(`Error: ${error.message}`);
    }
  };

  const handleConfigCommand = () => {
    setShowConfigWizard(true);
    setInputValue('');
  };

  // Verificar si el input es un comando
  const isCommand = (input) => {
    const commands = ['add', 'config', 'projects', 'branches', 'status', 'commit', 'push'];
    const firstWord = input.split(' ')[0];
    return commands.includes(firstWord);
  };

  return (
    <div className="app">
      {/* Header */}
      <div className="header">
        <div className="header-left">
          <Terminal size={20} />
          <span className="app-name">Git Manage</span>
          {gitConfig && (!gitConfig.git?.installed || !gitConfig.config?.configured) && (
            <button 
              className="config-warning"
              onClick={() => setShowConfigWizard(true)}
              title="Git no configurado - Haz clic para configurar"
            >
              <AlertCircle size={16} />
              <span>Configurar Git</span>
            </button>
          )}
        </div>
        <div className="header-right">
          <button 
            className="icon-button"
            onClick={() => setShowConfigWizard(true)}
            title="Configurar Git"
          >
            <Settings size={18} />
          </button>
          <button 
            className="icon-button"
            onClick={() => setShowAddProject(true)}
            title="Agregar proyecto"
          >
            <Plus size={18} />
          </button>
        </div>
      </div>

      {/* Input principal */}
      <div className="input-container">
        <Search className="search-icon" size={20} />
        <input
          ref={inputRef}
          type="text"
          className="main-input"
          placeholder="Escribe un comando (config, add, projects, branches...) o busca proyectos..."
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          autoFocus
        />
      </div>

      {/* Mensajes */}
      {message && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="message"
        >
          {message}
        </motion.div>
      )}

      {/* Lista de proyectos */}
      <AnimatePresence>
        {filteredProjects.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="projects-list"
          >
            {filteredProjects.map((project, index) => (
              <motion.div
                key={project.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                className={`project-item ${selectedIndex === index ? 'selected' : ''}`}
                onClick={() => handleProjectSelect(project)}
                onMouseEnter={() => setSelectedIndex(index)}
              >
                <div className="project-info">
                  <div className="project-name">
                    <FolderOpen size={16} />
                    <span>{project.name}</span>
                  </div>
                  <div className="project-path">{project.path}</div>
                </div>
                <div className="project-actions">
                  <button
                    className="action-button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveProject(project.id);
                    }}
                    title="Eliminar proyecto"
                  >
                    <Trash2 size={14} />
                  </button>
                  <ChevronRight size={16} />
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Comandos sugeridos */}
      <div className="suggestions">
        <div className="suggestion-title">Comandos disponibles:</div>
        <div className="suggestion-items">
          <span 
            className="suggestion-item highlight"
            onClick={handleConfigCommand}
            style={{ cursor: 'pointer' }}
          >
            config
          </span>
          <span className="suggestion-item">add &lt;nombre&gt; &lt;ruta&gt;</span>
          <span className="suggestion-item">projects</span>
          <span className="suggestion-item">branches</span>
          <span className="suggestion-item">status</span>
          <span className="suggestion-item">commit &lt;mensaje&gt;</span>
          <span className="suggestion-item">push</span>
        </div>
      </div>

      {/* Modal agregar proyecto */}
      <AnimatePresence>
        {showAddProject && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="modal-overlay"
            onClick={() => setShowAddProject(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <h3>Agregar Proyecto Git</h3>
                <button 
                  className="close-button"
                  onClick={() => setShowAddProject(false)}
                >
                  <X size={20} />
                </button>
              </div>
              
              <div className="modal-body">
                <div className="form-group">
                  <label>Nombre del proyecto</label>
                  <input
                    type="text"
                    value={newProject.name}
                    onChange={(e) => setNewProject(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="Ej: mi-proyecto"
                    className="form-input"
                  />
                </div>
                
                <div className="form-group">
                  <label>Ruta del proyecto</label>
                  <div className="path-input-group">
                    <input
                      type="text"
                      value={newProject.path}
                      onChange={(e) => setNewProject(prev => ({ ...prev, path: e.target.value }))}
                      placeholder="/ruta/al/proyecto"
                      className="form-input"
                    />
                    <button 
                      className="browse-button"
                      onClick={handleBrowsePath}
                    >
                      Buscar
                    </button>
                  </div>
                </div>
              </div>
              
              <div className="modal-footer">
                <button 
                  className="btn-secondary"
                  onClick={() => setShowAddProject(false)}
                >
                  Cancelar
                </button>
                <button 
                  className="btn-primary"
                  onClick={handleAddProject}
                  disabled={!newProject.name || !newProject.path}
                >
                  <Check size={16} />
                  Agregar
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Wizard de configuración Git */}
      <AnimatePresence>
        {showConfigWizard && (
          <GitConfigWizard
            onClose={() => setShowConfigWizard(false)}
            onComplete={() => {
              setShowConfigWizard(false);
              setMessage('✅ Git configurado exitosamente');
              checkGitConfig();
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;