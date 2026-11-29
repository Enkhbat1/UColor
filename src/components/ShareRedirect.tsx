"use client";
import { useEffect } from "react";

/** Old share links pointed at "/#r=…"; results now live on /analyze. */
export default function ShareRedirect() {
  useEffect(() => {
    if (/[#&]r=/.test(location.hash)) location.replace("/analyze" + location.hash);
  }, []);
  return null;
}
