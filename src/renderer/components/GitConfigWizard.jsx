                  Atrás
                </button>
                <button 
                  className="btn-primary"
                  onClick={() => {
                    if (onComplete) onComplete();
                    if (onClose) onClose();
                  }}
                >
                  <Check size={16} />
                  Completar configuración
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
};

export default GitConfigWizard;