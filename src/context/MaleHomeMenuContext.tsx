import React, { createContext, useContext, useMemo, useState } from "react";

type MaleHomeMenuContextValue = {
  menuVisible: boolean;
  openMenu: () => void;
  closeMenu: () => void;
};

const MaleHomeMenuContext = createContext<MaleHomeMenuContextValue | null>(null);

export function MaleHomeMenuProvider({ children }: { children: React.ReactNode }) {
  const [menuVisible, setMenuVisible] = useState(false);

  const value = useMemo(
    () => ({
      menuVisible,
      openMenu: () => setMenuVisible(true),
      closeMenu: () => setMenuVisible(false),
    }),
    [menuVisible]
  );

  return (
    <MaleHomeMenuContext.Provider value={value}>{children}</MaleHomeMenuContext.Provider>
  );
}

export function useMaleHomeMenu() {
  const ctx = useContext(MaleHomeMenuContext);
  if (!ctx) {
    throw new Error("useMaleHomeMenu must be used within MaleHomeMenuProvider");
  }
  return ctx;
}
