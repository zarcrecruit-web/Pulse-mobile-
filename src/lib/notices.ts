// The licences and notices the app ships with, for More › About › Open-source licences (src/screens/more/Licenses.tsx).
// Legal text: names, licence names and the Required Notice lines stay verbatim and untranslated. LICENSE's PolyForm
// Noncommercial terms ask that anyone who gets a copy of Pulse also gets these terms (or their URL) and the Required
// Notice lines; the MIT, Apache-2.0, BSD and OFL works below ask for their notices too.

export type Notice = {
  name: string;
  /** The licence, as its SPDX name or title. */
  license: string;
  /** Copyright and Required Notice lines, verbatim. */
  lines: string[];
  url: string;
  /** Only in the Android build (native code iOS doesn't include). */
  androidOnly?: boolean;
};

export const POLYFORM_URL = "https://polyformproject.org/licenses/noncommercial/1.0.0";

export const NOTICES: readonly Notice[] = [
  {
    name: "Pulse Mobile",
    license: "PolyForm Noncommercial License 1.0.0",
    lines: [
      "Required Notice: Copyright (c) 2026 Aditya Jindal (https://github.com/adityaongit)",
      "Required Notice: Copyright 2026 NoopApp (https://github.com/ryanbr/noop), for the scoring code ported in src/core/scoring/",
    ],
    url: POLYFORM_URL,
  },
  {
    name: "MuscleMap (body map outlines)",
    license: "MIT",
    lines: ["Copyright (c) 2026 Melih Colpan"],
    url: "https://github.com/melihcolpan/MuscleMap",
  },
  { name: "Inter", license: "SIL Open Font License 1.1", lines: ["Copyright 2020 The Inter Project Authors (https://github.com/rsms/inter)"], url: "https://github.com/rsms/inter" },
  {
    name: "Space Grotesk",
    license: "SIL Open Font License 1.1",
    lines: ["Copyright 2020 The Space Grotesk Project Authors (https://github.com/floriankarsten/space-grotesk)"],
    url: "https://github.com/floriankarsten/space-grotesk",
  },
  { name: "React Native", license: "MIT", lines: ["Copyright (c) Meta Platforms, Inc. and affiliates."], url: "https://github.com/facebook/react-native" },
  { name: "Expo", license: "MIT", lines: ["Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)"], url: "https://github.com/expo/expo" },
  {
    name: "Golden Gate",
    license: "Apache-2.0",
    lines: ["See its NOTICE file for the components it includes and their copyright lines"],
    url: "https://github.com/Google-Health-API/golden-gate",
    androidOnly: true,
  },
  { name: "Mbed TLS", license: "Apache-2.0", lines: ["Copyright The Mbed TLS Contributors"], url: "https://github.com/Mbed-TLS/mbedtls", androidOnly: true },
  { name: "lwIP", license: "BSD-3-Clause", lines: ["Copyright (c) 2001, 2002 Swedish Institute of Computer Science"], url: "https://savannah.nongnu.org/projects/lwip/", androidOnly: true },
  { name: "fitbit-air", license: "MIT", lines: ["Copyright (c) 2026 Thore Koritzius"], url: "https://github.com/ThoreKoritzius/fitbit-air", androidOnly: true },
];

/** The notices a platform's build carries. */
export const noticesFor = (os: string) => NOTICES.filter((n) => !n.androidOnly || os === "android");
