import Swal, { type SweetAlertOptions, type SweetAlertResult } from "sweetalert2";

let isPatched = false;

/** Radix Dialog sets body pointer-events:none; Swal is portaled outside the layer and cannot receive clicks. */
const enableSwalInteraction = () => {
    document.querySelectorAll<HTMLElement>(".swal2-container").forEach((el) => {
        el.style.pointerEvents = "auto";
        el.style.zIndex = "10001";
    });
};

/**
 * Patches Swal.fire once so alerts work above open Radix/shadcn dialogs (e.g. change password).
 */
export const initSwalForRadixDialogs = () => {
    if (isPatched || typeof window === "undefined") return;
    isPatched = true;

    const originalFire = Swal.fire.bind(Swal);

    Swal.fire = ((...args: any[]): Promise<SweetAlertResult> => {
        const options: SweetAlertOptions =
            typeof args[0] === "string"
                ? {
                      title: args[0],
                      text: args[1] as string | undefined,
                      icon: args[2] as SweetAlertOptions["icon"],
                  }
                : (args[0] as SweetAlertOptions) ?? {};

        const userDidOpen = options.didOpen;

        return originalFire({
            ...options,
            allowOutsideClick: options.allowOutsideClick ?? false,
            stopKeydownPropagation: options.stopKeydownPropagation ?? true,
            didOpen: (popup) => {
                enableSwalInteraction();
                Swal.getContainer()?.addEventListener("pointerdown", (e) => e.stopPropagation(), true);
                userDidOpen?.(popup);
            },
        });
    }) as any;
};

export const fireSwal = (options: SweetAlertOptions) => {
    initSwalForRadixDialogs();
    return Swal.fire(options);
};
