import type { CopilotChatLabels } from '@copilotkit/react-core/v2'

// French texts of CopilotChat (its defaults are in English). Some only appear
// with features we do not use (voice input, attachments, ratings), translated anyway.
export const chatLabels: Partial<CopilotChatLabels> = {
  chatInputPlaceholder: 'Écrivez votre message…',
  chatInputToolbarStartTranscribeButtonLabel: 'Dicter',
  chatInputToolbarCancelTranscribeButtonLabel: 'Annuler',
  chatInputToolbarFinishTranscribeButtonLabel: 'Terminer',
  chatInputToolbarAddButtonLabel: 'Ajouter des pièces jointes',
  chatInputToolbarToolsButtonLabel: 'Outils',
  assistantMessageToolbarCopyCodeLabel: 'Copier',
  assistantMessageToolbarCopyCodeCopiedLabel: 'Copié',
  assistantMessageToolbarCopyMessageLabel: 'Copier',
  assistantMessageToolbarInspectorLabel: 'Voir dans l’inspecteur',
  assistantMessageToolbarInspectorDescription: 'Ouvrir ce message dans l’inspecteur',
  assistantMessageToolbarInspectorLocalOnlyLabel: 'Local uniquement',
  assistantMessageToolbarInspectorLocalOnlyDescription: 'Visible seulement en développement, sur localhost. Jamais en production.',
  assistantMessageToolbarInspectorTitle: 'Inspecteur CopilotKit',
  assistantMessageToolbarInspectorHideLabel: 'Masquer cette icône',
  assistantMessageToolbarInspectorHideDescription: 'Jusqu’au rechargement de la page',
  assistantMessageToolbarThumbsUpLabel: 'Bonne réponse',
  assistantMessageToolbarThumbsDownLabel: 'Mauvaise réponse',
  assistantMessageToolbarReadAloudLabel: 'Lire à voix haute',
  assistantMessageToolbarRegenerateLabel: 'Régénérer',
  userMessageToolbarCopyMessageLabel: 'Copier',
  userMessageToolbarEditMessageLabel: 'Modifier',
  chatDisclaimerText: 'L’IA peut se tromper. Vérifiez les informations importantes.',
  chatToggleOpenLabel: 'Ouvrir le chat',
  chatToggleCloseLabel: 'Fermer le chat',
  modalHeaderTitle: 'Assistant SoprIA',
  welcomeMessageText: 'Comment puis-je vous aider aujourd’hui ?',
}
