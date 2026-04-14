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

  async checkoutBranch(projectPath, branch, onProgress) {
    try {
      const options = {
        baseDir: projectPath,
      };
      
      if (onProgress) {
        options.progress = onProgress;
      }
      
      const git = simpleGit(options);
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

  async add(projectPath, files) {
    try {
      const git = simpleGit(projectPath);
      const list = Array.isArray(files) ? files.filter(Boolean) : [];
      if (!list.length) {
        return { success: true, message: 'Nada para agregar' };
      }
      await git.add(list);
      return { success: true, message: 'Archivos agregados', files: list };
    } catch (error) {
      throw new Error(`Error haciendo add: ${error.message}`);
    }
  }

  async commit(projectPath, message, files) {
    try {
      const git = simpleGit(projectPath);

      const list = Array.isArray(files) ? files.filter(Boolean) : null;

      if (list && list.length) {
        await git.add(list);
      } else {
        await git.add('.');
      }
      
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

  async push(projectPath, remote = 'origin', branch = '') {
    try {
      const git = simpleGit(projectPath);
      // In case local branch has no remote tracking branch or has a different name,
      // try normal push first, if it fails because of upstream mismatch, it will be handled
      // by the client code calling pushSetUpstream.
      const pushResult = branch ? await git.push(remote, branch) : await git.push();
      
      return {
        success: true,
        message: 'Push realizado',
        result: pushResult,
      };
    } catch (error) {
      throw new Error(`Error haciendo push: ${error.message}`);
    }
  }

  async pull(projectPath, remote = 'origin', branch = '', onProgress) {
    try {
      const options = {
        baseDir: projectPath,
      };
      
      if (onProgress) {
        options.progress = onProgress;
      }
      
      const git = simpleGit(options);
      const pullResult = branch ? await git.pull(remote, branch) : await git.pull();
      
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

  async pushSetUpstream(projectPath, branchName, remote = 'origin') {
    try {
      const git = simpleGit(projectPath);
      const result = await git.raw(['push', '-u', remote, `HEAD:${branchName}`]);
      return {
        success: true,
        message: `Push con upstream (${remote}/${branchName}) realizado`,
        result,
      };
    } catch (error) {
      throw new Error(`Error haciendo push -u: ${error.message}`);
    }
  }

  async getBranchesAll(projectPath) {
    try {
      const git = simpleGit(projectPath);
      const branchSummary = await git.branch(['-a']);
      return {
        current: branchSummary.current,
        branches: branchSummary.all,
        locals: branchSummary.branches,
      };
    } catch (error) {
      throw new Error(`Error obteniendo ramas: ${error.message}`);
    }
  }

  async merge(projectPath, branchName) {
    try {
      const git = simpleGit(projectPath);
      const result = await git.merge([branchName]);
      return { success: true, message: 'Merge realizado', result };
    } catch (error) {
      throw new Error(`Error haciendo merge: ${error.message}`);
    }
  }

  async rebase(projectPath, branchName) {
    try {
      const git = simpleGit(projectPath);
      const result = await git.raw(['rebase', branchName]);
      return { success: true, message: 'Rebase realizado', result };
    } catch (error) {
      throw new Error(`Error haciendo rebase: ${error.message}`);
    }
  }

  async createBranchFrom(projectPath, newBranch, baseBranch) {
    try {
      const git = simpleGit(projectPath);
      const rawBase = (baseBranch || '').toString().trim();
      const baseRef = rawBase.startsWith('remotes/') ? rawBase.slice('remotes/'.length) : rawBase;
      const remotes = await git.getRemotes(true);
      const remoteNames = new Set((remotes || []).map((r) => r.name).filter(Boolean));
      const prefix = baseRef.includes('/') ? baseRef.split('/')[0] : null;
      const isRemoteTracking = prefix ? remoteNames.has(prefix) : false;

      if (isRemoteTracking) {
        await git.checkout(['-b', newBranch, '--track', baseRef]);
      } else {
        await git.checkout(['-b', newBranch, baseRef]);
      }
      return { success: true, message: `Rama creada: ${newBranch}`, branch: newBranch, base: baseBranch };
    } catch (error) {
      throw new Error(`Error creando rama: ${error.message}`);
    }
  }
}

module.exports = GitService;
