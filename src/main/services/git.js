const simpleGit = require('simple-git');

class GitService {
  constructor() {
    this.git = simpleGit();
  }

  async getBranches(projectPath) {
    try {
      const git = simpleGit(projectPath);
      const branchSummary = await git.branch();
      
      return {
        current: branchSummary.current,
        branches: branchSummary.all,
        locals: branchSummary.branches,
      };
    } catch (error) {
      throw new Error(`Error obteniendo ramas: ${error.message}`);
    }
  }

  async checkoutBranch(projectPath, branch) {
    try {
      const git = simpleGit(projectPath);
      await git.checkout(branch);
      
      return {
        success: true,
        message: `Cambiado a rama: ${branch}`,
        branch,
      };
    } catch (error) {
      throw new Error(`Error cambiando rama: ${error.message}`);
    }
  }

  async createBranch(projectPath, branchName) {
    try {
      const git = simpleGit(projectPath);
      await git.checkoutLocalBranch(branchName);
      
      return {
        success: true,
        message: `Rama creada: ${branchName}`,
        branch: branchName,
      };
    } catch (error) {
      throw new Error(`Error creando rama: ${error.message}`);
    }
  }

  async getStatus(projectPath) {
    try {
      const git = simpleGit(projectPath);
      const status = await git.status();
      
      return {
        current: status.current,
        tracking: status.tracking,
        ahead: status.ahead,
        behind: status.behind,
        files: status.files,
        not_added: status.not_added,
        created: status.created,
        deleted: status.deleted,
        modified: status.modified,
        conflicted: status.conflicted,
      };
    } catch (error) {
      throw new Error(`Error obteniendo status: ${error.message}`);
    }
  }

  async commit(projectPath, message) {
    try {
      const git = simpleGit(projectPath);
      
      // Primero agregar todos los cambios
      await git.add('.');
      
      // Luego hacer commit
      const commitResult = await git.commit(message);
      
      return {
        success: true,
        message: 'Commit realizado',
        commit: commitResult,
      };
    } catch (error) {
      throw new Error(`Error haciendo commit: ${error.message}`);
    }
  }

  async push(projectPath) {
    try {
      const git = simpleGit(projectPath);
      const pushResult = await git.push();
      
      return {
        success: true,
        message: 'Push realizado',
        result: pushResult,
      };
    } catch (error) {
      throw new Error(`Error haciendo push: ${error.message}`);
    }
  }

  async pull(projectPath) {
    try {
      const git = simpleGit(projectPath);
      const pullResult = await git.pull();
      
      return {
        success: true,
        message: 'Pull realizado',
        result: pullResult,
      };
    } catch (error) {
      throw new Error(`Error haciendo pull: ${error.message}`);
    }
  }

  async fetch(projectPath) {
    try {
      const git = simpleGit(projectPath);
      const fetchResult = await git.fetch();
      
      return {
        success: true,
        message: 'Fetch realizado',
        result: fetchResult,
      };
    } catch (error) {
      throw new Error(`Error haciendo fetch: ${error.message}`);
    }
  }

  async isGitRepository(projectPath) {
    try {
      const git = simpleGit(projectPath);
      await git.status();
      return true;
    } catch (error) {
      return false;
    }
  }
}

module.exports = GitService;