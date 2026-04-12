import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  Copy,
  ExternalLink,
  KeyRound,
  Settings,
  Shield,
  X
} from 'lucide-react';

const GitConfigWizard = ({ onClose, onComplete }) => {
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState(0);
  const [report, setReport] = useState(null);
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [sshEmail, setSshEmail] = useState('');
  const [keyType, setKeyType] = useState('ed25519');
  const [sshResult, setSshResult] = useState(null);
  const [sshInstructions, setSshInstructions] = useState(null);
  const [testResults, setTestResults] = useState({ github: null, gitlab: null });
  const [actionError, setActionError] = useState('');

  const initialFocusRef = useRef(null);
  const electronAPI = window.electronAPI;

  const steps = useMemo(
    () => [
      { title: 'Estado', icon: <Settings size={16} /> },
      { title: 'Identidad', icon: <Shield size={16} /> },
      { title: 'SSH', icon: <KeyRound size={16} /> },
      { title: 'Finalizar', icon: <Check size={16} /> }
    ],
    []
  );

  const refresh = async () => {
    setLoading(true);
    setActionError('');
    try {
      if (!electronAPI) {
        setReport(null);
        setStep(0);
        setActionError('La API de Electron no está disponible en el navegador.');
        return;
      }

      const nextReport = await electronAPI.checkGitConfig();
      setReport(nextReport);
      setUserName(nextReport?.config?.user?.name || '');
      setUserEmail(nextReport?.config?.user?.email || '');
      setSshEmail(nextReport?.config?.user?.email || '');
      if (!nextReport?.git?.installed) {
        setStep(0);
      } else if (!nextReport?.config?.configured) {
        setStep(1);
      } else if (!nextReport?.ssh?.hasSshKey) {
        setStep(2);
      } else {
        setStep(3);
      }
    } catch (error) {
      setActionError(error?.message || 'Error verificando configuración');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (onClose) onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (loading) return;
    if (!initialFocusRef.current) return;
    initialFocusRef.current.focus();
  }, [loading, step]);

  useEffect(() => {
    const run = async () => {
      if (!electronAPI) return;
      if (!report?.git?.installed) return;
      try {
        const instructions = await electronAPI.getInstructions('ssh');
        if (instructions?.error) return;
        setSshInstructions(instructions);
      } catch {
        setSshInstructions(null);
      }
    };
    run();
  }, [electronAPI, report?.git?.installed, report?.ssh?.publicKeyContent]);

  const copyToClipboard = async (text) => {
    setActionError('');
    try {
      await navigator.clipboard.writeText(text);
    } catch (error) {
      setActionError(error?.message || 'No se pudo copiar');
    }
  };

  const handleSaveIdentity = async () => {
    setActionError('');
    try {
      if (!electronAPI) {
        setActionError('Esta acción requiere la aplicación Electron.');
        return;
      }

      const result = await electronAPI.setupGitConfig(userName.trim(), userEmail.trim());
      if (!result?.success) {
        setActionError(result?.error || 'No se pudo configurar Git');
        return;
      }
      await refresh();
      setStep(2);
    } catch (error) {
      setActionError(error?.message || 'Error configurando Git');
    }
  };

  const handleGenerateSsh = async () => {
    setActionError('');
    setSshResult(null);
    try {
      if (!electronAPI) {
        setActionError('Esta acción requiere la aplicación Electron.');
        return;
      }

      const result = await electronAPI.generateSshKey(sshEmail.trim(), keyType);
      if (!result?.success) {
        setActionError(result?.error || 'No se pudo generar la clave SSH');
        return;
      }
      setSshResult(result);
      await refresh();
    } catch (error) {
      setActionError(error?.message || 'Error generando clave SSH');
    }
  };

  const handleTestSsh = async (provider) => {
    setActionError('');
    setTestResults((prev) => ({ ...prev, [provider]: { loading: true } }));
    try {
      if (!electronAPI) {
        setTestResults((prev) => ({ ...prev, [provider]: { success: false, error: 'Requiere Electron' } }));
        return;
      }
      const result = await electronAPI.testSshConnection(provider);
      setTestResults((prev) => ({ ...prev, [provider]: result }));
    } catch (error) {
      setTestResults((prev) => ({
        ...prev,
        [provider]: { success: false, error: error?.message || 'Error' }
      }));
    }
  };

  const canGoBack = step > 0 && report?.git?.installed;

  return (
    <motion.div
      className="wizard-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={() => (onClose ? onClose() : null)}
    >
      <motion.div
        className="wizard"
        initial={{ scale: 0.98, opacity: 0, y: 10 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.98, opacity: 0, y: 10 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="wizard-header">
          <div className="wizard-title">
            <Settings size={18} />
            <span>Configuración de Git</span>
          </div>
          <button className="close-button" onClick={() => (onClose ? onClose() : null)} aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>

        <div className="wizard-steps" role="tablist" aria-label="Pasos de configuración">
          {steps.map((s, i) => (
            <div
              key={s.title}
              className={`wizard-step ${i === step ? 'active' : ''} ${i < step ? 'done' : ''}`}
            >
              <div className="wizard-step-icon">{s.icon}</div>
              <div className="wizard-step-title">{s.title}</div>
            </div>
          ))}
        </div>

        <div className="wizard-body">
          {loading && (
            <div className="loading-overlay">
              <div className="spinner" />
              <div className="loading-text">Verificando configuración...</div>
            </div>
          )}

          {!loading && actionError && (
            <div className="alert alert-error">
              <AlertCircle size={16} />
              <span>{actionError}</span>
            </div>
          )}

          {!loading && step === 0 && (
            <div className="wizard-panel">
              <div className="panel-title">Estado del sistema</div>
              {report?.git?.installed ? (
                <div className="success-card">
                  <div className="success-header">
                    <Check size={20} />
                    <h4>Git está instalado</h4>
                  </div>
                  <div className="muted">Versión: {report?.git?.version}</div>
                </div>
              ) : (
                <div className="alert alert-warn">
                  <AlertCircle size={18} />
                  <div className="alert-content">
                    <div className="alert-title">Git no está instalado</div>
                    <div className="muted">Instálalo para usar la aplicación.</div>
                  </div>
                </div>
              )}

              {!report?.git?.installed && report?.git?.instructions && (
                <div className="instructions-card">
                  <div className="instructions-title">{report.git.instructions.title}</div>
                  <ol className="instructions-list">
                    {report.git.instructions.steps?.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          )}

          {!loading && step === 1 && (
            <div className="wizard-panel">
              <div className="panel-title">Identidad global</div>
              <div className="panel-subtitle">Se usa para commits en todos tus repositorios.</div>

              <div className="form-grid">
                <div className="form-group">
                  <label>Nombre</label>
                  <input
                    ref={initialFocusRef}
                    className="form-input"
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    placeholder="Ej: Tu Nombre"
                    autoComplete="name"
                  />
                </div>
                <div className="form-group">
                  <label>Email</label>
                  <input
                    className="form-input"
                    value={userEmail}
                    onChange={(e) => setUserEmail(e.target.value)}
                    placeholder="ej: tu@email.com"
                    autoComplete="email"
                  />
                </div>
              </div>
            </div>
          )}

          {!loading && step === 2 && (
            <div className="wizard-panel">
              <div className="panel-title">Claves SSH</div>
              <div className="panel-subtitle">Recomendado para push/pull sin contraseña.</div>

              {report?.ssh?.hasSshKey && report?.ssh?.publicKeyContent ? (
                <div className="public-key-box">
                  <div className="public-key-header">
                    <span>Clave pública</span>
                    <button
                      className="test-button"
                      onClick={() => copyToClipboard(report.ssh.publicKeyContent)}
                      type="button"
                    >
                      <Copy size={14} />
                      Copiar
                    </button>
                  </div>
                  <pre className="public-key">{report.ssh.publicKeyContent}</pre>
                </div>
              ) : (
                <div className="instructions-card">
                  <div className="instructions-title">Generar nueva clave</div>
                  <div className="form-grid">
                    <div className="form-group">
                      <label>Email (comentario)</label>
                      <input
                        ref={initialFocusRef}
                        className="form-input"
                        value={sshEmail}
                        onChange={(e) => setSshEmail(e.target.value)}
                        placeholder="tu@email.com"
                      />
                    </div>
                    <div className="form-group">
                      <label>Tipo de clave</label>
                      <select className="form-input" value={keyType} onChange={(e) => setKeyType(e.target.value)}>
                        <option value="ed25519">ed25519</option>
                        <option value="rsa">rsa</option>
                      </select>
                    </div>
                  </div>
                  <div className="wizard-actions">
                    <button className="btn-primary" onClick={handleGenerateSsh} type="button">
                      <KeyRound size={16} />
                      Generar clave SSH
                    </button>
                  </div>
                </div>
              )}

              {sshResult?.success && sshResult?.publicKey && (
                <div className="success-card">
                  <div className="success-header">
                    <Check size={20} />
                    <h4>Clave SSH generada</h4>
                  </div>
                  <div className="key-info">
                    <div className="key-field">
                      <div className="key-label">Privada</div>
                      <div className="key-value truncate" title={sshResult.privateKeyPath}>
                        {sshResult.privateKeyPath}
                      </div>
                    </div>
                    <div className="key-field">
                      <div className="key-label">Pública</div>
                      <div className="key-value truncate" title={sshResult.publicKeyPath}>
                        {sshResult.publicKeyPath}
                      </div>
                    </div>
                  </div>
                  <div className="public-key-box">
                    <div className="public-key-header">
                      <span>Clave pública</span>
                      <button className="test-button" onClick={() => copyToClipboard(sshResult.publicKey)} type="button">
                        <Copy size={14} />
                        Copiar
                      </button>
                    </div>
                    <pre className="public-key">{sshResult.publicKey}</pre>
                  </div>
                </div>
              )}

              {sshInstructions && (
                <div className="providers-grid">
                  {['github', 'gitlab'].map((provider) => {
                    const data = sshInstructions?.[provider];
                    if (!data) return null;
                    const tr = testResults[provider];
                    return (
                      <div key={provider} className="provider-card">
                        <div className="provider-header">
                          <div className={`provider-icon ${provider}`}>{provider.toUpperCase()}</div>
                          <button className="test-button" onClick={() => handleTestSsh(provider)} type="button">
                            Probar SSH
                          </button>
                        </div>
                        <div className="provider-steps">
                          <h4>{data.title}</h4>
                          <ol>
                            {data.steps?.map((s, idx) => (
                              <li key={idx}>
                                {typeof s === 'string' && s.startsWith('http') ? (
                                  <a href={s} target="_blank" rel="noreferrer">
                                    {s} <ExternalLink size={12} />
                                  </a>
                                ) : (
                                  <span>{s}</span>
                                )}
                              </li>
                            ))}
                          </ol>
                        </div>
                        {tr && (
                          <div className={`test-result ${tr.success ? 'success' : 'error'}`}>
                            {tr.success ? 'Conexión OK' : 'Conexión fallida'}
                            <div className="test-message">
                              {tr.loading ? 'Probando...' : tr.message || tr.error || tr.output || tr.details || ''}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {!loading && step === 3 && (
            <div className="wizard-panel">
              <div className="success-card">
                <div className="success-header">
                  <Check size={20} />
                  <h4>Listo</h4>
                </div>
                <div className="muted">
                  Git está configurado{report?.ssh?.hasSshKey ? ' y tu SSH está listo.' : '.'}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="wizard-footer">
          <div className="wizard-footer-left">
            {canGoBack && (
              <button className="btn-secondary" onClick={() => setStep((s) => Math.max(0, s - 1))} type="button">
                <ChevronLeft size={16} />
                Atrás
              </button>
            )}
          </div>
          <div className="wizard-footer-right">
            {step === 1 && (
              <button
                className="btn-primary"
                onClick={handleSaveIdentity}
                disabled={!userName.trim() || !userEmail.trim()}
                type="button"
              >
                <Check size={16} />
                Guardar
              </button>
            )}
            {step === 2 && (
              <button className="btn-primary" onClick={() => setStep(3)} type="button">
                <Check size={16} />
                Continuar
              </button>
            )}
            {step === 3 && (
              <button
                className="btn-primary"
                onClick={() => {
                  if (onComplete) onComplete();
                  if (onClose) onClose();
                }}
                type="button"
              >
                <Check size={16} />
                Completar configuración
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default GitConfigWizard;
