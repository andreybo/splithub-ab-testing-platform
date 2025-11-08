import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { AiOutlineEye, AiOutlineEyeInvisible } from 'react-icons/ai';
import { HiOutlineBars3 } from 'react-icons/hi2';
import { MdRefresh } from 'react-icons/md';
import Card from './Card';

const SortableItem = ({ id, children, isVisible, onToggleVisibility }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`
        group flex items-center gap-2 py-1.5 px-2 -mx-2 rounded-md transition-all duration-150
        ${isDragging ? 'opacity-50 shadow-lg z-10' : ''}
        ${isVisible ? 'bg-white' : 'bg-gray-50 opacity-60'}
        hover:bg-indigo-50
      `}
    >
      {/* Drag Handle */}
      <div
        {...attributes}
        {...listeners}
        className="cursor-grab active:cursor-grabbing p-1 rounded hover:bg-gray-100 transition-colors"
      >
        <HiOutlineBars3 className="w-3 h-3 text-gray-400" />
      </div>

      {/* Visibility Toggle */}
      <button
        onClick={() => onToggleVisibility(id)}
        className="p-1 rounded hover:bg-gray-100 transition-colors"
      >
        {isVisible ? (
          <AiOutlineEye className="w-3 h-3 text-gray-500" />
        ) : (
          <AiOutlineEyeInvisible className="w-3 h-3 text-gray-400" />
        )}
      </button>      {/* Content */}
      <div className="flex-1 min-w-0">
        {children}
      </div>
    </li>
  );
};

const QuickNavigation = ({ items: initialItems }) => {
  const [items, setItems] = useState([]);
  const [visibilityState, setVisibilityState] = useState({});

  const LOCAL_STORAGE_KEY = 'quickNavigation';

  // Memoize initialItems to prevent unnecessary re-renders
  const memoizedInitialItems = useMemo(() => initialItems, [JSON.stringify(initialItems)]);

  // Initialize default state function
  const initializeDefaultState = useCallback(() => {
    setItems(memoizedInitialItems);
    const defaultVisibility = {};
    memoizedInitialItems.forEach(item => {
      defaultVisibility[item.id] = true;
    });
    setVisibilityState(defaultVisibility);
  }, [memoizedInitialItems]);

  // Initialize items and visibility state
  useEffect(() => {
    const savedState = localStorage.getItem(LOCAL_STORAGE_KEY);

    if (savedState) {
      try {
        const { itemOrder, visibility } = JSON.parse(savedState);

        // Ensure all current items are included and new items are added
        const currentItemIds = memoizedInitialItems.map(item => item.id);
        const savedItemIds = itemOrder || [];

        // Add new items that weren't in saved state
        const newItems = currentItemIds.filter(id => !savedItemIds.includes(id));
        const finalOrder = [...savedItemIds.filter(id => currentItemIds.includes(id)), ...newItems];

        // Reorder items according to saved order
        const orderedItems = finalOrder.map(id =>
          memoizedInitialItems.find(item => item.id === id)
        ).filter(Boolean);

        setItems(orderedItems);

        // Set visibility state with defaults for new items
        const finalVisibility = { ...visibility };
        currentItemIds.forEach(id => {
          if (!(id in finalVisibility)) {
            finalVisibility[id] = true; // New items are visible by default
          }
        });

        setVisibilityState(finalVisibility);
      } catch (error) {
        console.error('Error loading navigation state:', error);
        initializeDefaultState();
      }
    } else {
      initializeDefaultState();
    }
  }, [memoizedInitialItems, initializeDefaultState]);  // Save state to localStorage whenever items or visibility changes
  useEffect(() => {
    if (items.length > 0 && Object.keys(visibilityState).length > 0) {
      const state = {
        itemOrder: items.map(item => item.id),
        visibility: visibilityState
      };

      // Avoid unnecessary updates by comparing with current localStorage
      const currentState = localStorage.getItem(LOCAL_STORAGE_KEY);
      const newStateString = JSON.stringify(state);

      if (currentState !== newStateString) {
        localStorage.setItem(LOCAL_STORAGE_KEY, newStateString);
        // Dispatch custom event to notify other components
        window.dispatchEvent(new CustomEvent('quickNavigationUpdate'));
      }
    }
  }, [items, visibilityState]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event) => {
    const { active, over } = event;

    if (active.id !== over?.id) {
      setItems((items) => {
        const oldIndex = items.findIndex(item => item.id === active.id);
        const newIndex = items.findIndex(item => item.id === over.id);

        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const handleToggleVisibility = (itemId) => {
    setVisibilityState(prev => ({
      ...prev,
      [itemId]: !prev[itemId]
    }));
  };

  const handleReset = () => {
    localStorage.removeItem(LOCAL_STORAGE_KEY);
    initializeDefaultState();
  };

  const visibleItems = items.filter(item => visibilityState[item.id]);

  return (
    <Card>
      {/* Custom Header with Title and Reset Button */}
      <div className="flex justify-between items-center pb-3">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white">Quick Navigation</h3>
        <button
          onClick={handleReset}
          className="p-1.5 rounded hover:bg-gray-100 transition-colors group"
          title="Reset to default order and visibility"
        >
          <MdRefresh className="w-4 h-4 text-gray-400 group-hover:text-gray-600" />
        </button>
      </div>

      <div className="max-h-[60vh] overflow-x-hidden overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={items.map(item => item.id)}
            strategy={verticalListSortingStrategy}
          >
            <ul className="flex flex-col space-y-1">
              {items.map((item) => (
                <SortableItem
                  key={item.id}
                  id={item.id}
                  isVisible={visibilityState[item.id]}
                  onToggleVisibility={handleToggleVisibility}
                >
                  <a
                    className={`
                      block text-xs font-medium transition-colors duration-150
                      ${visibilityState[item.id]
                        ? 'text-gray-600 hover:text-indigo-600'
                        : 'text-gray-400 line-through'
                      }
                    `}
                    href={visibilityState[item.id] ? `#${item.id}` : undefined}
                    onClick={!visibilityState[item.id] ? (e) => e.preventDefault() : undefined}
                  >
                    {item.label}
                  </a>
                </SortableItem>
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      </div>

      {visibleItems.length !== items.length && (
        <div className="mt-3 pt-3 border-t border-gray-200">
          <div className="text-xs text-gray-500">
            {visibleItems.length} of {items.length} sections visible
          </div>
        </div>
      )}
    </Card>
  );
};

export default QuickNavigation;
