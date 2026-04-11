const fs = require('fs');
const path = require('path');
const { execSync, spawn } = require('child_process');
const os = require('os');

class GitConfigService {
  constructor() {
    this.homeDir = os.homedir();
    this.gitConfigPath = path.join(this.homeDir, '.gitconfig');
    this.sshDir = path.join(this.homeDir, '.ssh');
  }

  // Verificar si Git está instalado
  isGitInstalled() {
    try {
      const version = execSync('git --version', { encoding: 'utf8' });
      return {
        installed: true,
        version: version.trim(),
        message: 'Git está instalado correctamente'
      };
    } catch (error) {
      return {
        installed: false,
        error: 'Git no está instalado o no está en el PATH',
        instructions: this.getInstallInstructions()
      };
    }
  }

  // Verificar configuración básica de Git
  checkGitConfig() {
    const config = {
      user: { name: null, email: null },
      configured: false,
      missing: []
    };

    try {
      // Verificar nombre
      try {
        config.user.name = execSync('git config --global user.name', { encoding: 'utf8' }).trim();
      } catch (error) {
        config.missing.push('user.name');
      }

      // Verificar email
      try {
        config.user.email = execSync('git config --global user.email', { encoding: 'utf8' }).trim();
      } catch (error) {
        config.missing.push('user.email');
      }

      config.configured = config.missing.length === 0;
      
      return {
        ...config,
        message: config.configured 
          ? 'Git configurado correctamente' 
          : `Faltan configuraciones: ${config.missing.join(', ')}`
      };
    } catch (error) {
      return {
        ...config,
        error: 'Error verificando configuración Git',
        details: error.message
      };
    }
  }

  // Verificar configuración SSH
  checkSshConfig() {
    const sshConfig = {
      hasSshKey: false,
      sshDirExists: false,
      publicKey: null,
      privateKey: null,
      keyType: null
    };

    try {
      // Verificar si existe directorio .ssh
      sshConfig.sshDirExists = fs.existsSync(this.sshDir);
      
      if (sshConfig.sshDirExists) {
        // Buscar claves SSH comunes
        const keyPatterns = [
          'id_rsa', 'id_ed25519', 'id_ecdsa', 'id_dsa'
        ];

        for (const keyName of keyPatterns) {
          const privateKeyPath = path.join(this.sshDir, keyName);
          const publicKeyPath = path.join(this.sshDir, `${keyName}.pub`);

          if (fs.existsSync(privateKeyPath) && fs.existsSync(publicKeyPath)) {
            sshConfig.hasSshKey = true;
            sshConfig.privateKey = privateKeyPath;
            sshConfig.publicKey = publicKeyPath;
            sshConfig.keyType = keyName;
            
            try {
              sshConfig.publicKeyContent = fs.readFileSync(publicKeyPath, 'utf8').trim();
            } catch (error) {
              sshConfig.publicKeyContent = null;
            }
            break;
          }
        }
      }

      return {
        ...sshConfig,
        message: sshConfig.hasSshKey 
          ? `Clave SSH encontrada: ${sshConfig.keyType}`
          : 'No se encontraron claves SSH configuradas'
      };
    } catch (error) {
      return {
        ...sshConfig,
        error: 'Error verificando configuración SSH',
        details: error.message
      };
    }
  }

  // Configurar Git globalmente
  configureGit(userName, userEmail) {
    const results = [];
    
    try {
      // Configurar nombre
      if (userName) {
        execSync(`git config --global user.name "${userName}"`, { encoding: 'utf8' });
        results.push({ field: 'user.name', success: true, value: userName });
      }

      // Configurar email
      if (userEmail) {
        execSync(`git config --global user.email "${userEmail}"`, { encoding: 'utf8' });
        results.push({ field: 'user.email', success: true, value: userEmail });
      }

      // Configuraciones recomendadas adicionales
      execSync('git config --global pull.rebase false', { encoding: 'utf8' });
      execSync('git config --global init.defaultBranch main', { encoding: 'utf8' });
      
      results.push({ field: 'pull.rebase', success: true, value: 'false' });
      results.push({ field: 'init.defaultBranch', success: true, value: 'main' });

      return {
        success: true,
        message: 'Git configurado exitosamente',
        results
      };
    } catch (error) {
      return {
        success: false,
        error: 'Error configurando Git',
        details: error.message,
        results
      };
    }
  }

  // Generar nueva clave SSH
  generateSshKey(email, keyType = 'ed25519') {
    const keyName = `id_${keyType}`;
    const privateKeyPath = path.join(this.sshDir, keyName);
    const publicKeyPath = path.join(this.sshDir, `${keyName}.pub`);

    // Crear directorio .ssh si no existe
    if (!fs.existsSync(this.sshDir)) {
      fs.mkdirSync(this.sshDir, { mode: 0o700 });
    }

    try {
      // Generar clave SSH
      const comment = email ? `${email} (generated by Git Manage)` : 'Git Manage';
      execSync(`ssh-keygen -t ${keyType} -C "${comment}" -f "${privateKeyPath}" -N ""`, {
        encoding: 'utf8',
        stdio: 'inherit'
      });

      // Leer clave pública generada
      const publicKey = fs.readFileSync(publicKeyPath, 'utf8').trim();

      return {
        success: true,
        message: `Clave SSH ${keyType} generada exitosamente`,
        privateKeyPath,
        publicKeyPath,
        publicKey,
        keyType,
        instructions: this.getSshSetupInstructions(publicKey)
      };
    } catch (error) {
      return {
        success: false,
        error: 'Error generando clave SSH',
        details: error.message
      };
    }
  }

  // Obtener instrucciones de instalación según SO
  getInstallInstructions() {
    const platform = os.platform();
    
    const instructions = {
      win32: {
        title: 'Instalar Git en Windows',
        steps: [
          '1. Descarga Git desde: https://git-scm.com/download/win',
          '2. Ejecuta el instalador',
          '3. Sigue las opciones por defecto (recomendado)',
          '4. Reinicia la terminal después de instalar'
        ]
      },
      darwin: {
        title: 'Instalar Git en macOS',
        steps: [
          '1. Instala Homebrew si no lo tienes: /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"',
          '2. Ejecuta: brew install git',
          '3. O descarga desde: https://git-scm.com/download/mac'
        ]
      },
      linux: {
        title: 'Instalar Git en Linux',
        steps: [
          'Ubuntu/Debian: sudo apt update && sudo apt install git',
          'Fedora: sudo dnf install git',
          'Arch: sudo pacman -S git',
          'Verifica: git --version'
        ]
      }
    };

    return instructions[platform] || {
      title: 'Instalar Git',
      steps: [
        'Visita: https://git-scm.com/downloads',
        'Selecciona tu sistema operativo',
        'Sigue las instrucciones de instalación'
      ]
    };
  }

  // Obtener instrucciones para configurar SSH en GitHub/GitLab
  getSshSetupInstructions(publicKey) {
    return {
      github: {
        title: 'Configurar SSH en GitHub',
        steps: [
          '1. Ve a: https://github.com/settings/keys',
          '2. Haz clic en "New SSH key"',
          '3. Pega tu clave pública:',
          publicKey,
          '4. Dale un título (ej: "Git Manage - Mi PC")',
          '5. Haz clic en "Add SSH key"',
          '6. Verifica: ssh -T git@github.com'
        ]
      },
      gitlab: {
        title: 'Configurar SSH en GitLab',
        steps: [
          '1. Ve a: https://gitlab.com/-/profile/keys',
          '2. Haz clic en "Add new key"',
          '3. Pega tu clave pública:',
          publicKey,
          '4. Dale un título',
          '5. Haz clic en "Add key"',
          '6. Verifica: ssh -T git@gitlab.com'
        ]
      },
      general: {
        title: 'Instrucciones generales SSH',
        steps: [
          '1. Copia tu clave pública:',
          publicKey,
          '2. Agrega la clave a tu proveedor Git',
          '3. Configura el remoto: git remote set-url origin git@github.com:usuario/repo.git',
          '4. Prueba la conexión SSH'
        ]
      }
    };
  }

  // Verificar conexión SSH con proveedor
  testSshConnection(provider = 'github') {
    const hosts = {
      github: 'git@github.com',
      gitlab: 'git@gitlab.com'
    };

    const host = hosts[provider] || hosts.github;

    try {
      const result = execSync(`ssh -T ${host}`, { 
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', 'pipe']
      });

      return {
        success: true,
        provider,
        message: result.trim(),
        connected: true
      };
    } catch (error) {
      // SSH devuelve error 1 incluso cuando funciona (por el mensaje de bienvenida)
      const output = error.stdout?.toString() || error.stderr?.toString() || '';
      
      if (output.includes('successfully authenticated') || output.includes('You\'ve successfully authenticated')) {
        return {
          success: true,
          provider,
          message: 'Autenticación SSH exitosa',
          connected: true,
          output: output.trim()
        };
      }

      return {
        success: false,
        provider,
        error: 'Error de conexión SSH',
        details: error.message,
        output: output.trim(),
        connected: false
      };
    }
  }

  // Obtener resumen completo de configuración
  getFullConfigReport() {
    const gitInstall = this.isGitInstalled();
    const gitConfig = this.checkGitConfig();
    const sshConfig = this.checkSshConfig();

    return {
      timestamp: new Date().toISOString(),
      platform: os.platform(),
      homeDir: this.homeDir,
      git: gitInstall,
      config: gitConfig,
      ssh: sshConfig,
      recommendations: this.getRecommendations(gitInstall, gitConfig, sshConfig)
    };
  }

  // Generar recomendaciones basadas en el estado
  getRecommendations(gitInstall, gitConfig, sshConfig) {
    const recommendations = [];

    if (!gitInstall.installed) {
      recommendations.push({
        priority: 'high',
        type: 'install',
        message: 'Instalar Git en el sistema',
        instructions: gitInstall.instructions
      });
    }

    if (!gitConfig.configured) {
      recommendations.push({
        priority: 'high',
        type: 'config',
        message: 'Configurar nombre y email de Git',
        fields: gitConfig.missing
      });
    }

    if (!sshConfig.hasSshKey) {
      recommendations.push({
        priority: 'medium',
        type: 'ssh',
        message: 'Generar clave SSH para autenticación segura',
        benefit: 'Permite push/pull sin contraseña'
      });
    }

    return recommendations;
  }
}

module.exports = GitConfigService;