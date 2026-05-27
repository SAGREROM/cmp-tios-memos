import { useState, createContext, useContext, useCallback } from 'react'

const DeleteContext = createContext()

export function DeleteProvider({ children }) {
  const [deleteState, setDeleteState] = useState({ open: false, type: '', id: '', onConfirm: null })

  const confirmDelete = useCallback((type, id, onConfirm) => {
    setDeleteState({ open: true, type, id, onConfirm })
  }, [])

  const close = useCallback(() => {
    setDeleteState({ open: false, type: '', id: '', onConfirm: null })
  }, [])

  return (
    <DeleteContext.Provider value={{ deleteState, confirmDelete, closeDelete: close }}>
      {children}
    </DeleteContext.Provider>
  )
}

export function useDelete() {
  return useContext(DeleteContext)
}

export default function ConfirmDeleteModal() {
  // This is a placeholder - the actual delete modal is managed via DeleteProvider
  // For simplicity, each section handles its own delete confirmation inline
  return null
}
