import { useState, useEffect, useCallback } from 'react';
import api, { moveMediaBetweenLists, removeMediaFromList, shareList } from '@shared/api/api';
import { useToast } from '@shared/context/useToast';
import { refreshWatchlist } from '@shared/hooks/useWatchlist';
import { getMediaKey } from '@shared/lib/mediaKey';

export function useMyListsLogic() {
  const [lists, setLists] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [activeListId, setActiveListId] = useState(null);
  const [selectedItems, setSelectedItems] = useState([]);

  const toast = useToast();

  const [modals, setModals] = useState({
    deleteList: { isOpen: false, listId: null },
    deleteSelected: { isOpen: false },
    editList: { isOpen: false, listId: null, listName: '', description: '' },
    createList: { isOpen: false, listName: '', description: '' }
  });

  const loadLists = useCallback(async (signal) => {
    try {
      const data = await api.get('/users/lists/me', { signal });
      if (Array.isArray(data)) {
        setLists(data);
      } else {
        setLists([]);
      }
    } catch (error) {
      if (error.name !== 'CanceledError') {
        setLists([]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadLists(controller.signal);
    return () => controller.abort();
  }, [loadLists]);

  const startManagingList = useCallback((listId) => {
    setIsSelectionMode(true);
    setActiveListId(listId);
    setSelectedItems([]);
  }, []);

  const cancelSelectionMode = useCallback(() => {
    setIsSelectionMode(false);
    setActiveListId(null);
    setSelectedItems([]);
  }, []);

  const toggleItemSelection = useCallback((listId, media) => {
    if (activeListId && activeListId !== listId) return;

    setSelectedItems(prev => {
      const key = getMediaKey(media);
      const exists = prev.find(item => item.listId === listId && item.key === key);
      if (exists) {
        return prev.filter(item => item !== exists);
      } else {
        return [...prev, { listId, key, mediaId: media.id, mediaType: media.media_type || 'movie' }];
      }
    });
  }, [activeListId]);

  const promptDeleteList = useCallback((listId) => {
    setModals(prev => ({ ...prev, deleteList: { isOpen: true, listId } }));
  }, []);

  const closeModals = useCallback(() => {
    setModals({
      deleteList: { isOpen: false, listId: null },
      deleteSelected: { isOpen: false },
      editList: { isOpen: false, listId: null, listName: '', description: '' },
      createList: { isOpen: false, listName: '', description: '' }
    });
  }, []);

  const confirmDeleteList = useCallback(async () => {
    const { listId } = modals.deleteList;
    if (!listId) return;

    try {
      await api.delete(`/users/lists/${listId}`);
      setLists(prev => prev.filter(l => l.id !== listId));
      toast.success('Lista Excluída', 'A lista foi removida com sucesso.');
    } catch {
      toast.error('Erro', 'Não foi possível excluir a lista.');
      loadLists();
    } finally {
      closeModals();
    }
  }, [modals.deleteList, toast, loadLists, closeModals]);

  const promptDeleteSelected = useCallback(() => {
    if (selectedItems.length === 0) return;
    setModals(prev => ({ ...prev, deleteSelected: { isOpen: true } }));
  }, [selectedItems]);

  const confirmDeleteSelected = useCallback(async () => {
    try {
      await Promise.all(selectedItems.map(item =>
        removeMediaFromList(item.listId, item.mediaId, item.mediaType)
      ));
      refreshWatchlist();

      setLists(prevLists => prevLists.map(list => {
        const itemsToRemove = selectedItems
          .filter(selected => selected.listId === list.id)
          .map(selected => selected.key);
        
        if (itemsToRemove.length > 0) {
          return { 
            ...list, 
            items: list.items.filter(item => !itemsToRemove.includes(getMediaKey(item))),
            updatedAt: new Date().toISOString()
          };
        }
        return list;
      }));

      toast.success('Itens Removidos', `${selectedItems.length} itens foram removidos.`);
      cancelSelectionMode();
    } catch {
      toast.error('Erro', 'Falha ao remover alguns itens.');
      loadLists();
    } finally {
      closeModals();
    }
  }, [selectedItems, toast, cancelSelectionMode, loadLists, closeModals]);

  const openCreateModal = useCallback(() => {
    setModals(prev => ({ ...prev, createList: { isOpen: true, listName: '', description: '' } }));
  }, []);

  const handleCreateList = useCallback(async () => {
    const { listName, description } = modals.createList;
    if (!listName.trim()) return toast.error('Nome obrigatório');

    try {
      const res = await api.post('/users/lists', { 
        listName, 
        description: description || '', 
        isPublic: true 
      });
      
      const newList = { 
        id: res.listId || res.data?.listId, 
        name: listName, 
        description: description || '', 
        items: [], 
        isPublic: true,
        updatedAt: new Date().toISOString()
      };
      setLists(prev => [newList, ...prev]);
      toast.success('Lista Criada', `A lista "${listName}" foi criada.`);
      closeModals();
    } catch {
      toast.error('Erro', 'Não foi possível criar a lista.');
    }
  }, [modals.createList, toast, closeModals]);

  const openEditModal = useCallback((list) => {
    setModals(prev => ({ 
      ...prev, 
      editList: { 
        isOpen: true, 
        listId: list.id, 
        listName: list.name, 
        description: list.description 
      } 
    }));
  }, []);

  const handleEditList = useCallback(async () => {
    const { listId, listName, description } = modals.editList;
    if (!listName.trim()) return toast.error('Nome obrigatório');

    try {
      await api.post('/users/lists', { listId, listName, description });
      
      setLists(prev => prev.map(l => {
        if (l.id === listId) {
          return { 
            ...l, 
            name: listName, 
            description,
            updatedAt: new Date().toISOString() 
          };
        }
        return l;
      }));

      toast.success('Lista Atualizada', 'As alterações foram salvas.');
      closeModals();
    } catch {
      toast.error('Erro', 'Não foi possível editar a lista.');
    }
  }, [modals.editList, toast, closeModals]);

  const handleShareList = useCallback(async (list) => {
    if (!list.isPublic) return toast.error('Privado', 'Torne a lista pública para compartilhar.');
    
    try {
      await shareList({
        listId: list.id,
        content: `Confira minha nova coleção: ${list.name}`
      });
      toast.success('Compartilhado', 'A coleção foi publicada no seu feed!');
    } catch {
      toast.error('Erro', 'Falha ao compartilhar a coleção.');
    }
  }, [toast]);

  const handleMoveMedia = useCallback(async (sourceListId, targetListId, mediaItem) => {
    try {
      await moveMediaBetweenLists({
        sourceListId,
        targetListId,
        mediaId: mediaItem.id,
        mediaType: mediaItem.media_type || 'movie',
      });
      refreshWatchlist();

      setLists((current) => current.map((list) => {
        if (list.id === sourceListId) {
          return {
            ...list,
            items: (list.items || []).filter((item) => getMediaKey(item) !== getMediaKey(mediaItem)),
          };
        }
        if (list.id === targetListId) {
          const alreadyContains = (list.items || []).some(
            (item) => getMediaKey(item) === getMediaKey(mediaItem),
          );
          return alreadyContains
            ? list
            : { ...list, items: [...(list.items || []), mediaItem] };
        }
        return list;
      }));
      toast.success('Título movido', 'O título foi transferido para a lista escolhida.');
      return true;
    } catch (error) {
      toast.error('Não foi possível mover', error.response?.data?.message || 'Tente novamente em instantes.');
      return false;
    }
  }, [toast]);

  const updateModalState = useCallback((modalName, field, value) => {
    setModals(prev => ({
      ...prev,
      [modalName]: {
        ...prev[modalName],
        [field]: value
      }
    }));
  }, []);

  return {
    lists,
    loading,
    modals,
    selection: {
      isActive: isSelectionMode,
      activeListId,
      items: selectedItems,
      startManaging: startManagingList,
      cancel: cancelSelectionMode,
      toggleItem: toggleItemSelection
    },
    actions: {
      promptDeleteList,
      confirmDeleteList,
      promptDeleteSelected,
      confirmDeleteSelected,
      closeModals,
      openCreateModal,
      handleCreateList,
      openEditModal,
      handleEditList,
      handleShareList,
      handleMoveMedia,
      refresh: loadLists,
      updateModalState
    }
  };
}
