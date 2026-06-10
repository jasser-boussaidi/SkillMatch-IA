/**
 * Styles crédibilité : vert (fiable), jaune (peu crédible), rouge (non crédible).
 * Alerte identité → toujours rouge.
 */

export function hasIdentityAlert(alerteIdentite, incoherences = []) {
    if (alerteIdentite === true) return true;
    return (incoherences || []).some((inc) => {
        const t = String(inc).toLowerCase();
        return t.includes('alerte identité') || t.includes('alerte identite');
    });
}

/**
 * @param {number|null|undefined} value - indice 0-100
 * @param {{ alerteIdentite?: boolean, incoherences?: string[] }} options
 */
export function getCredibilityVisuals(value, options = {}) {
    const { alerteIdentite = false, incoherences = [] } = options;

    if (value === null || value === undefined || Number.isNaN(Number(value))) {
        return {
            level: 'na',
            bg: '#e2e8f0',
            color: '#64748b',
            textColor: '#94a3b8',
            progressColor: '#cbd5e1',
            badgeBg: '#e2e8f0',
            badgeColor: '#64748b',
            label: 'Non disponible',
            scoreLabel: 'N/A',
        };
    }

    const score = Math.max(0, Math.min(100, Math.round(Number(value))));

    if (hasIdentityAlert(alerteIdentite, incoherences)) {
        return {
            level: 'identity',
            bg: 'rgba(239, 68, 68, 0.18)',
            color: '#b91c1c',
            textColor: '#b91c1c',
            progressColor: '#ef4444',
            badgeBg: 'rgba(239, 68, 68, 0.18)',
            badgeColor: '#b91c1c',
            label: 'Identité non crédible',
            scoreLabel: `${score}%`,
        };
    }

    if (score >= 80) {
        return {
            level: 'credible',
            bg: 'rgba(16, 185, 129, 0.15)',
            color: '#047857',
            textColor: '#047857',
            progressColor: '#10b981',
            badgeBg: 'rgba(16, 185, 129, 0.15)',
            badgeColor: '#047857',
            label: 'Profil crédible',
            scoreLabel: `${score}%`,
        };
    }

    if (score >= 50) {
        return {
            level: 'medium',
            bg: 'rgba(245, 158, 11, 0.18)',
            color: '#a16207',
            textColor: '#a16207',
            progressColor: '#f59e0b',
            badgeBg: 'rgba(245, 158, 11, 0.18)',
            badgeColor: '#a16207',
            label: 'Peu crédible',
            scoreLabel: `${score}%`,
        };
    }

    return {
        level: 'low',
        bg: 'rgba(239, 68, 68, 0.18)',
        color: '#b91c1c',
        textColor: '#b91c1c',
        progressColor: '#ef4444',
        badgeBg: 'rgba(239, 68, 68, 0.18)',
        badgeColor: '#b91c1c',
        label: 'Non crédible',
        scoreLabel: `${score}%`,
    };
}
