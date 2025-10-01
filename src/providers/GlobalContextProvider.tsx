"use client"
import { createContext, Dispatch, ReactNode, useContext, useEffect, useReducer } from "react";

type GlobalState = {
    sidebarToogleFlag: boolean,
    loading: boolean
};

const initialState: GlobalState = {
    sidebarToogleFlag: true,
    loading: true
};

export enum GlobalActionType {
    TOGGLE_SIDEBAR = 'TOGGLE_SIDEBAR',
    SET_LOADING = 'SET_LOADING'
}

type GlobalAction =
    | { type: GlobalActionType.TOGGLE_SIDEBAR, payload: { toogleValue: boolean } }
    | { type: GlobalActionType.SET_LOADING, payload: { loading: boolean } };

const globalReducer = (state: GlobalState, action: GlobalAction): GlobalState => {
    switch (action.type) {
        case GlobalActionType.TOGGLE_SIDEBAR:
            return {
                ...state,
                sidebarToogleFlag: action.payload.toogleValue
            };
        case GlobalActionType.SET_LOADING:
            return {
                ...state,
                loading: action.payload.loading
            };
        default:
            throw new Error('Unhandled action type');
    }
};

interface GlobalContextType {
    state: GlobalState;
    Dispatch: Dispatch<GlobalAction>,
    handleSidebarToogle: () => void
}

const GlobalContext = createContext<GlobalContextType | undefined>(undefined);

const GlobalContextProvider = ({ children }: { children: ReactNode }) => {
    const [state, Dispatch] = useReducer(globalReducer, initialState);

    const handleSidebarToogle = () => {
        const newToggleValue = !state.sidebarToogleFlag;
        // Only save to localStorage on larger screens
        if (window.innerWidth >= 991) {
            localStorage.setItem('sidebarToggle', String(newToggleValue));
        }
        Dispatch({ type: GlobalActionType.TOGGLE_SIDEBAR, payload: { toogleValue: newToggleValue } });
    }

    useEffect(() => {
        const handleResize = () => {
            if (window.innerWidth < 991) {
                // Force sidebar closed on small screens
                Dispatch({ type: GlobalActionType.TOGGLE_SIDEBAR, payload: { toogleValue: true } });
            } else {
                // On larger screens, use localStorage value
                const sidebarToogleLocalValue = localStorage.getItem('sidebarToggle');
                if (sidebarToogleLocalValue !== null) {
                    Dispatch({ type: GlobalActionType.TOGGLE_SIDEBAR, payload: { toogleValue: JSON.parse(sidebarToogleLocalValue) } });
                }
            }
        };

        // Initial check
        handleResize();

        // Add resize listener
        window.addEventListener('resize', handleResize);

        setTimeout(() => {
            Dispatch({ type: GlobalActionType.SET_LOADING, payload: { loading: false } });
        }, 300);

        // Cleanup
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    return (
        <GlobalContext.Provider value={{ state, Dispatch, handleSidebarToogle }}>
            {children}
        </GlobalContext.Provider>
    )
}

export const useGlobalContext = (): GlobalContextType => {
    const context = useContext(GlobalContext)
    if (!context) {
        throw new Error("context not available")
    }
    return context
}

export default GlobalContextProvider