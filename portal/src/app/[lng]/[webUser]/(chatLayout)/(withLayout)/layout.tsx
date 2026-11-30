import { AppShell } from "@/components/layout/AppShell";
import Footer from "@/components/layout/Footer";
import Main from "@/components/layout/Main";
import Sidebar from "@/components/layout/Sidebar";
import { ReactNode } from "react";

type layoutProps = {
    children: ReactNode;
};

function Layout({ children }: layoutProps) {
    return (
        <div className="main-wrapper">
            <div className="main-layout-wrapper">
                <Sidebar />
                <Main>
                    <AppShell>{children}</AppShell>
                </Main>
                <Footer />
            </div>
        </div>
    );
}

export default Layout;
