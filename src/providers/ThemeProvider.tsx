import { ThemeProvider as ThemeProviders } from "next-themes";
import { type ThemeProviderProps } from "next-themes/dist/types";
import GlobalContextProvider from "./GlobalContextProvider";

function ThemeProvider({ children, ...props }: ThemeProviderProps) {
    return (
        <ThemeProviders {...props}>
            <GlobalContextProvider>{children}</GlobalContextProvider>
        </ThemeProviders>
    )
}

export default ThemeProvider;