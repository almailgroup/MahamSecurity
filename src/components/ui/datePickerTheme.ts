import defaultDayPickerClassNames from "react-day-picker/style.module.css";

/** Merges react-day-picker module classes with theme hook class for CSS variables. */
export const themedDayPickerClassNames = {
    ...defaultDayPickerClassNames,
    root: `${defaultDayPickerClassNames.root} rdp-theme-root`,
};
