// Keep in sync with backend/app/importer.py and the README.
export const IMPORT_ACCEPT = '.txt,.md,.markdown,.docx'
export const IMPORT_EXTENSIONS = ['.txt', '.md', '.markdown', '.docx']
export const IMPORT_MAX_MB = 5
export const IMPORT_HELP = `Supports .txt, .md, .docx up to ${IMPORT_MAX_MB} MB`

/** Client-side pre-check for a friendlier message; the server enforces the same rules. */
export function checkImportFile(file: File): string | null {
  const dot = file.name.lastIndexOf('.')
  const ext = dot >= 0 ? file.name.slice(dot).toLowerCase() : ''
  if (!IMPORT_EXTENSIONS.includes(ext)) return 'Unsupported file type. Supported: .txt, .md, .docx'
  if (file.size === 0) return 'File is empty'
  if (file.size > IMPORT_MAX_MB * 1024 * 1024) return `File is too large (max ${IMPORT_MAX_MB} MB)`
  return null
}
