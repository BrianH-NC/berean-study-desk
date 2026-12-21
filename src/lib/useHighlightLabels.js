import { useCallback } from 'react'
import { useAuth } from '../App'
import { supabase } from './supabase'
import { preferencesFor } from './preferences'

// The owner's color labels, and a save that keeps every other preference as it is.
export function useHighlightLabels() {
  const user = useAuth()
  const labels = preferencesFor(user).highlightLabels
  const saveLabels = useCallback(async next => {
    const { data: { user: current } } = await supabase.auth.getUser()
    const preferences = preferencesFor(current || user)
    const { error } = await supabase.auth.updateUser({ data: { bsd_preferences: { ...preferences, highlightLabels: next } } })
    if (error) throw error
  }, [user])
  return [labels, saveLabels]
}
