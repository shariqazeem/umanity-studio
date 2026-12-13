/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/umanity_studio.json`.
 */
export type UmanityStudio = {
  "address": "E13BjRztWDboayQXThfKkppChiVz22FXue7u613WXYJV",
  "metadata": {
    "name": "umanityStudio",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Umanity Studio: limited editions sold as pre-orders, with a help share held until proof"
  },
  "instructions": [
    {
      "name": "acceptAdmin",
      "discriminator": [
        112,
        42,
        45,
        90,
        116,
        181,
        13,
        170
      ],
      "accounts": [
        {
          "name": "newAdmin",
          "signer": true
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "advanceStage",
      "discriminator": [
        245,
        116,
        218,
        214,
        50,
        98,
        155,
        205
      ],
      "accounts": [
        {
          "name": "admin",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "edition",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  100,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "edition.id",
                "account": "edition"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "buyFoil",
      "discriminator": [
        205,
        40,
        170,
        97,
        135,
        106,
        108,
        174
      ],
      "accounts": [
        {
          "name": "buyer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "daily",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  97,
                  105,
                  108,
                  121
                ]
              }
            ]
          }
        },
        {
          "name": "day",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  97,
                  121
                ]
              },
              {
                "kind": "arg",
                "path": "index"
              }
            ]
          }
        },
        {
          "name": "bear",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  101,
                  97,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "buyer"
              }
            ]
          }
        },
        {
          "name": "foil",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  102,
                  111,
                  105,
                  108
                ]
              },
              {
                "kind": "arg",
                "path": "index"
              },
              {
                "kind": "account",
                "path": "buyer"
              }
            ]
          }
        },
        {
          "name": "buyerToken",
          "writable": true
        },
        {
          "name": "treasuryToken",
          "writable": true
        },
        {
          "name": "usdcMint",
          "relations": [
            "config"
          ]
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "index",
          "type": "u32"
        }
      ]
    },
    {
      "name": "collect",
      "discriminator": [
        208,
        47,
        194,
        155,
        17,
        98,
        82,
        236
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "bear"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "daily",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  97,
                  105,
                  108,
                  121
                ]
              }
            ]
          }
        },
        {
          "name": "day",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  97,
                  121
                ]
              },
              {
                "kind": "arg",
                "path": "index"
              }
            ]
          }
        },
        {
          "name": "bear",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  101,
                  97,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "index",
          "type": "u32"
        }
      ]
    },
    {
      "name": "createEdition",
      "discriminator": [
        135,
        127,
        186,
        53,
        236,
        181,
        38,
        199
      ],
      "accounts": [
        {
          "name": "admin",
          "writable": true,
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "edition",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  100,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "config.edition_count",
                "account": "config"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "edition"
              }
            ]
          }
        },
        {
          "name": "helpVault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  104,
                  101,
                  108,
                  112
                ]
              },
              {
                "kind": "account",
                "path": "edition"
              }
            ]
          }
        },
        {
          "name": "usdcMint",
          "relations": [
            "config"
          ]
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "editionArgs"
            }
          }
        }
      ]
    },
    {
      "name": "initialize",
      "discriminator": [
        175,
        175,
        109,
        31,
        13,
        152,
        155,
        237
      ],
      "accounts": [
        {
          "name": "admin",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "program",
          "docs": [
            "Only the program's upgrade authority may initialize, so nobody can front-run the deploy."
          ],
          "address": "E13BjRztWDboayQXThfKkppChiVz22FXue7u613WXYJV"
        },
        {
          "name": "programData"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "join",
      "discriminator": [
        206,
        55,
        2,
        106,
        113,
        220,
        17,
        163
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "owner",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "daily",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  97,
                  105,
                  108,
                  121
                ]
              }
            ]
          }
        },
        {
          "name": "bear",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  101,
                  97,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "colour",
          "type": "u8"
        }
      ]
    },
    {
      "name": "markFulfilled",
      "discriminator": [
        40,
        188,
        159,
        127,
        20,
        151,
        228,
        191
      ],
      "accounts": [
        {
          "name": "admin",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "edition",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  100,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "edition.id",
                "account": "edition"
              }
            ]
          },
          "relations": [
            "receipt"
          ]
        },
        {
          "name": "receipt",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "openDaily",
      "discriminator": [
        198,
        110,
        193,
        206,
        70,
        226,
        153,
        128
      ],
      "accounts": [
        {
          "name": "admin",
          "writable": true,
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "daily",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  97,
                  105,
                  108,
                  121
                ]
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "dailyArgs"
            }
          }
        },
        {
          "name": "firstDay",
          "type": "u32"
        }
      ]
    },
    {
      "name": "payFromReserve",
      "discriminator": [
        5,
        213,
        90,
        221,
        107,
        29,
        74,
        115
      ],
      "accounts": [
        {
          "name": "admin",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "edition",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  100,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "edition.id",
                "account": "edition"
              }
            ]
          },
          "relations": [
            "receipt"
          ]
        },
        {
          "name": "receipt"
        },
        {
          "name": "buyerToken",
          "writable": true
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "edition"
              }
            ]
          }
        },
        {
          "name": "usdcMint",
          "relations": [
            "config"
          ]
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    },
    {
      "name": "postDay",
      "discriminator": [
        72,
        81,
        194,
        120,
        115,
        193,
        79,
        117
      ],
      "accounts": [
        {
          "name": "scribe",
          "writable": true,
          "signer": true,
          "relations": [
            "daily"
          ]
        },
        {
          "name": "daily",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  97,
                  105,
                  108,
                  121
                ]
              }
            ]
          }
        },
        {
          "name": "day",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  97,
                  121
                ]
              },
              {
                "kind": "arg",
                "path": "index"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "index",
          "type": "u32"
        },
        {
          "name": "facts",
          "type": {
            "defined": {
              "name": "dayFacts"
            }
          }
        }
      ]
    },
    {
      "name": "postProof",
      "discriminator": [
        112,
        117,
        74,
        221,
        176,
        119,
        95,
        28
      ],
      "accounts": [
        {
          "name": "admin",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "edition",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  100,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "edition.id",
                "account": "edition"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "proofHash",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        },
        {
          "name": "proofUri",
          "type": "string"
        }
      ]
    },
    {
      "name": "preorder",
      "discriminator": [
        241,
        251,
        102,
        15,
        73,
        132,
        155,
        205
      ],
      "accounts": [
        {
          "name": "buyer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "edition",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  100,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "edition.id",
                "account": "edition"
              }
            ]
          }
        },
        {
          "name": "receipt",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  101,
                  99,
                  101,
                  105,
                  112,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "edition"
              },
              {
                "kind": "account",
                "path": "edition.sold.saturating_add(1)",
                "account": "edition"
              }
            ]
          }
        },
        {
          "name": "buyerToken",
          "writable": true
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "edition"
              }
            ]
          }
        },
        {
          "name": "helpVault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  104,
                  101,
                  108,
                  112
                ]
              },
              {
                "kind": "account",
                "path": "edition"
              }
            ]
          }
        },
        {
          "name": "usdcMint",
          "relations": [
            "config"
          ]
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "pieces",
          "type": "u32"
        }
      ]
    },
    {
      "name": "proposeAdmin",
      "discriminator": [
        121,
        214,
        199,
        212,
        87,
        39,
        117,
        234
      ],
      "accounts": [
        {
          "name": "admin",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "newAdmin",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "refund",
      "discriminator": [
        2,
        96,
        183,
        251,
        63,
        208,
        46,
        46
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "edition",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  100,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "edition.id",
                "account": "edition"
              }
            ]
          },
          "relations": [
            "receipt"
          ]
        },
        {
          "name": "receipt",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  101,
                  99,
                  101,
                  105,
                  112,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "edition"
              },
              {
                "kind": "account",
                "path": "receipt.first_number",
                "account": "receipt"
              }
            ]
          }
        },
        {
          "name": "buyerToken",
          "writable": true
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "edition"
              }
            ]
          }
        },
        {
          "name": "helpVault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  104,
                  101,
                  108,
                  112
                ]
              },
              {
                "kind": "account",
                "path": "edition"
              }
            ]
          }
        },
        {
          "name": "usdcMint",
          "relations": [
            "config"
          ]
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "rejectProof",
      "discriminator": [
        47,
        42,
        1,
        111,
        46,
        221,
        227,
        107
      ],
      "accounts": [
        {
          "name": "admin",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "edition",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  100,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "edition.id",
                "account": "edition"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "releaseHelp",
      "discriminator": [
        62,
        123,
        91,
        255,
        216,
        32,
        218,
        137
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "edition",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  100,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "edition.id",
                "account": "edition"
              }
            ]
          }
        },
        {
          "name": "helpVault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  104,
                  101,
                  108,
                  112
                ]
              },
              {
                "kind": "account",
                "path": "edition"
              }
            ]
          }
        },
        {
          "name": "payeeToken",
          "writable": true
        },
        {
          "name": "usdcMint",
          "relations": [
            "config"
          ]
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "releaseReserve",
      "discriminator": [
        170,
        102,
        52,
        144,
        33,
        176,
        41,
        60
      ],
      "accounts": [
        {
          "name": "admin",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "edition",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  100,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "edition.id",
                "account": "edition"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "edition"
              }
            ]
          }
        },
        {
          "name": "studioToken",
          "writable": true
        },
        {
          "name": "usdcMint",
          "relations": [
            "config"
          ]
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "returnHelp",
      "discriminator": [
        200,
        94,
        88,
        47,
        77,
        231,
        218,
        135
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "edition",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  100,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "edition.id",
                "account": "edition"
              }
            ]
          },
          "relations": [
            "receipt"
          ]
        },
        {
          "name": "receipt",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  101,
                  99,
                  101,
                  105,
                  112,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "edition"
              },
              {
                "kind": "account",
                "path": "receipt.first_number",
                "account": "receipt"
              }
            ]
          }
        },
        {
          "name": "buyerToken",
          "writable": true
        },
        {
          "name": "helpVault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  104,
                  101,
                  108,
                  112
                ]
              },
              {
                "kind": "account",
                "path": "edition"
              }
            ]
          }
        },
        {
          "name": "usdcMint",
          "relations": [
            "config"
          ]
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "setDaily",
      "discriminator": [
        151,
        91,
        124,
        36,
        245,
        84,
        67,
        142
      ],
      "accounts": [
        {
          "name": "admin",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "daily",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  97,
                  105,
                  108,
                  121
                ]
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "dailyArgs"
            }
          }
        }
      ]
    },
    {
      "name": "setPaused",
      "discriminator": [
        91,
        60,
        125,
        192,
        176,
        225,
        166,
        218
      ],
      "accounts": [
        {
          "name": "admin",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "paused",
          "type": "bool"
        }
      ]
    },
    {
      "name": "settle",
      "discriminator": [
        175,
        42,
        185,
        87,
        144,
        131,
        102,
        212
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "edition",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  100,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "edition.id",
                "account": "edition"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "edition"
              }
            ]
          }
        },
        {
          "name": "studioToken",
          "writable": true
        },
        {
          "name": "usdcMint",
          "relations": [
            "config"
          ]
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    }
  ],
  "accounts": [
    {
      "name": "bear",
      "discriminator": [
        46,
        71,
        66,
        229,
        115,
        144,
        246,
        56
      ]
    },
    {
      "name": "config",
      "discriminator": [
        155,
        12,
        170,
        224,
        30,
        250,
        204,
        130
      ]
    },
    {
      "name": "daily",
      "discriminator": [
        78,
        20,
        77,
        207,
        99,
        103,
        132,
        148
      ]
    },
    {
      "name": "day",
      "discriminator": [
        132,
        133,
        176,
        230,
        205,
        147,
        21,
        51
      ]
    },
    {
      "name": "edition",
      "discriminator": [
        234,
        117,
        249,
        74,
        7,
        99,
        235,
        167
      ]
    },
    {
      "name": "foil",
      "discriminator": [
        52,
        149,
        154,
        27,
        14,
        168,
        241,
        231
      ]
    },
    {
      "name": "receipt",
      "discriminator": [
        39,
        154,
        73,
        106,
        80,
        102,
        145,
        153
      ]
    }
  ],
  "events": [
    {
      "name": "bearJoined",
      "discriminator": [
        57,
        94,
        30,
        198,
        121,
        176,
        195,
        205
      ]
    },
    {
      "name": "dayCollected",
      "discriminator": [
        87,
        132,
        206,
        115,
        155,
        236,
        165,
        139
      ]
    },
    {
      "name": "dayPosted",
      "discriminator": [
        135,
        5,
        243,
        104,
        241,
        183,
        223,
        181
      ]
    },
    {
      "name": "editionCreated",
      "discriminator": [
        47,
        218,
        118,
        190,
        87,
        104,
        45,
        97
      ]
    },
    {
      "name": "foilBought",
      "discriminator": [
        35,
        28,
        76,
        216,
        36,
        241,
        27,
        206
      ]
    },
    {
      "name": "helpReleased",
      "discriminator": [
        5,
        211,
        40,
        235,
        89,
        213,
        117,
        226
      ]
    },
    {
      "name": "helpReturned",
      "discriminator": [
        191,
        40,
        36,
        38,
        58,
        69,
        84,
        22
      ]
    },
    {
      "name": "preordered",
      "discriminator": [
        19,
        114,
        157,
        46,
        102,
        68,
        85,
        228
      ]
    },
    {
      "name": "proofPosted",
      "discriminator": [
        190,
        150,
        224,
        156,
        238,
        39,
        246,
        39
      ]
    },
    {
      "name": "proofRejected",
      "discriminator": [
        119,
        113,
        245,
        78,
        164,
        67,
        8,
        62
      ]
    },
    {
      "name": "refunded",
      "discriminator": [
        35,
        103,
        149,
        246,
        196,
        123,
        221,
        99
      ]
    },
    {
      "name": "reservePaid",
      "discriminator": [
        225,
        48,
        61,
        165,
        66,
        241,
        212,
        88
      ]
    },
    {
      "name": "settled",
      "discriminator": [
        232,
        210,
        40,
        17,
        142,
        124,
        145,
        238
      ]
    },
    {
      "name": "stageAdvanced",
      "discriminator": [
        238,
        247,
        141,
        164,
        52,
        239,
        99,
        134
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "paused",
      "msg": "The studio is paused"
    },
    {
      "code": 6001,
      "name": "notUpgradeAuthority",
      "msg": "Only the program's upgrade authority can initialize it"
    },
    {
      "code": 6002,
      "name": "zeroPrice",
      "msg": "The price must be above zero"
    },
    {
      "code": 6003,
      "name": "noHelpShare",
      "msg": "Every edition must hold a share for help"
    },
    {
      "code": 6004,
      "name": "badSplit",
      "msg": "The shares must add up to the price"
    },
    {
      "code": 6005,
      "name": "badPieces",
      "msg": "The piece counts are invalid"
    },
    {
      "code": 6006,
      "name": "badDeadlines",
      "msg": "The deadlines are invalid"
    },
    {
      "code": 6007,
      "name": "reviewTooLong",
      "msg": "The review window is too long"
    },
    {
      "code": 6008,
      "name": "uriTooLong",
      "msg": "A link is too long"
    },
    {
      "code": 6009,
      "name": "missingWallet",
      "msg": "A wallet is missing"
    },
    {
      "code": 6010,
      "name": "emptyProof",
      "msg": "Proof needs a file hash"
    },
    {
      "code": 6011,
      "name": "preordersClosed",
      "msg": "Pre-orders are closed"
    },
    {
      "code": 6012,
      "name": "notEnoughPieces",
      "msg": "Not enough pieces left"
    },
    {
      "code": 6013,
      "name": "stillOpen",
      "msg": "The edition is still taking pre-orders"
    },
    {
      "code": 6014,
      "name": "wrongStage",
      "msg": "The edition isn't at the right stage for this"
    },
    {
      "code": 6015,
      "name": "alreadyRefunded",
      "msg": "This receipt has already been refunded"
    },
    {
      "code": 6016,
      "name": "alreadyReturned",
      "msg": "This receipt's help share has already gone back"
    },
    {
      "code": 6017,
      "name": "deliveryDeadlinePassed",
      "msg": "The delivery deadline has passed"
    },
    {
      "code": 6018,
      "name": "deliveryDeadlineNotPassed",
      "msg": "The delivery deadline hasn't passed yet"
    },
    {
      "code": 6019,
      "name": "noProof",
      "msg": "No proof is waiting"
    },
    {
      "code": 6020,
      "name": "reviewWindowOpen",
      "msg": "The review window is still open"
    },
    {
      "code": 6021,
      "name": "helpSettled",
      "msg": "The help share has already been settled"
    },
    {
      "code": 6022,
      "name": "wrongOwner",
      "msg": "The token account belongs to someone else"
    },
    {
      "code": 6023,
      "name": "wrongMint",
      "msg": "The token account holds the wrong token"
    },
    {
      "code": 6024,
      "name": "nothingToPay",
      "msg": "There's nothing to pay"
    },
    {
      "code": 6025,
      "name": "reserveTooSmall",
      "msg": "The reserve doesn't hold that much"
    },
    {
      "code": 6026,
      "name": "noPendingAdmin",
      "msg": "No admin handover is pending"
    },
    {
      "code": 6027,
      "name": "overflow",
      "msg": "Arithmetic overflow"
    },
    {
      "code": 6028,
      "name": "dayNotOver",
      "msg": "A day can only be written once it's over"
    },
    {
      "code": 6029,
      "name": "beforeFirstDay",
      "msg": "That day is before the first day a shelf holds"
    },
    {
      "code": 6030,
      "name": "badFacts",
      "msg": "The day's facts don't add up"
    },
    {
      "code": 6031,
      "name": "badColour",
      "msg": "There's no bear in that colour"
    },
    {
      "code": 6032,
      "name": "dayClosed",
      "msg": "A day can only be collected on the day after it"
    },
    {
      "code": 6033,
      "name": "alreadyCollected",
      "msg": "This bear already collected that day"
    },
    {
      "code": 6034,
      "name": "shelfFull",
      "msg": "This shelf can't hold that day"
    }
  ],
  "types": [
    {
      "name": "bear",
      "docs": [
        "One person's bear: its number, its colour and every day it collected."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "number",
            "type": "u32"
          },
          {
            "name": "colour",
            "type": "u8"
          },
          {
            "name": "joinedAt",
            "type": "i64"
          },
          {
            "name": "shelf",
            "docs": [
              "One bit per day, counted from `Daily::first_day`."
            ],
            "type": {
              "array": [
                "u8",
                128
              ]
            }
          },
          {
            "name": "collected",
            "type": "u32"
          },
          {
            "name": "foils",
            "type": "u32"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "bearJoined",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "bear",
            "type": "pubkey"
          },
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "number",
            "type": "u32"
          },
          {
            "name": "colour",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "config",
      "docs": [
        "One per program. Holds who runs the studio and which mint is money."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "admin",
            "docs": [
              "Creates editions, posts proof and moves editions through production.",
              "Meant to become a multisig before real customer money."
            ],
            "type": "pubkey"
          },
          {
            "name": "pendingAdmin",
            "docs": [
              "Two-step handover: set by `propose_admin`, cleared by `accept_admin`."
            ],
            "type": "pubkey"
          },
          {
            "name": "usdcMint",
            "docs": [
              "The only token the studio takes (USDC)."
            ],
            "type": "pubkey"
          },
          {
            "name": "paused",
            "docs": [
              "Stops new editions, new pre-orders and the studio's own payouts. Refunds, help returns and",
              "releases to a delivery's fixed payee are never paused, and a paused edition that passes its",
              "delivery deadline settles as failed so buyers can be refunded."
            ],
            "type": "bool"
          },
          {
            "name": "editionCount",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "daily",
      "docs": [
        "The daily: each day the bear looks back at the market, and anyone with a bear can collect that day."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "scribe",
            "docs": [
              "Writes each day's record after the day ends. It can do nothing else."
            ],
            "type": "pubkey"
          },
          {
            "name": "treasury",
            "docs": [
              "The studio wallet whose USDC account receives foil money."
            ],
            "type": "pubkey"
          },
          {
            "name": "foilPrice",
            "docs": [
              "What a foil costs, in USDC base units."
            ],
            "type": "u64"
          },
          {
            "name": "firstDay",
            "docs": [
              "The first day a shelf can hold (days since the Unix epoch). It never changes."
            ],
            "type": "u32"
          },
          {
            "name": "bears",
            "docs": [
              "How many bears there are. The next bear's number is one more."
            ],
            "type": "u32"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "dailyArgs",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "scribe",
            "type": "pubkey"
          },
          {
            "name": "treasury",
            "type": "pubkey"
          },
          {
            "name": "foilPrice",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "day",
      "docs": [
        "One day's record. Its card is drawn from these facts, and the reaction is the program's, by the rule",
        "in `reaction_for`, so nobody picks it."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "index",
            "docs": [
              "Days since the Unix epoch (UTC)."
            ],
            "type": "u32"
          },
          {
            "name": "solOpen",
            "docs": [
              "SOL's price when the day opened and closed, and its low and high, in micro-USD."
            ],
            "type": "u64"
          },
          {
            "name": "solClose",
            "type": "u64"
          },
          {
            "name": "solLow",
            "type": "u64"
          },
          {
            "name": "solHigh",
            "type": "u64"
          },
          {
            "name": "solVolume",
            "docs": [
              "SOL traded during the day, in whole USD."
            ],
            "type": "u64"
          },
          {
            "name": "marketOpen",
            "docs": [
              "The whole crypto market's value when the day opened and closed, in whole USD."
            ],
            "type": "u64"
          },
          {
            "name": "marketClose",
            "type": "u64"
          },
          {
            "name": "reaction",
            "docs": [
              "0 asleep, 1 stare, 2 brow, 3 away. Never impressed."
            ],
            "type": "u8"
          },
          {
            "name": "factsHash",
            "docs": [
              "sha256 of the day's full facts as published, every number with its CoinGecko source."
            ],
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "postedAt",
            "type": "i64"
          },
          {
            "name": "collected",
            "type": "u32"
          },
          {
            "name": "foils",
            "type": "u32"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "dayCollected",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "bear",
            "type": "pubkey"
          },
          {
            "name": "index",
            "type": "u32"
          },
          {
            "name": "number",
            "type": "u32"
          }
        ]
      }
    },
    {
      "name": "dayFacts",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "solOpen",
            "type": "u64"
          },
          {
            "name": "solClose",
            "type": "u64"
          },
          {
            "name": "solLow",
            "type": "u64"
          },
          {
            "name": "solHigh",
            "type": "u64"
          },
          {
            "name": "solVolume",
            "type": "u64"
          },
          {
            "name": "marketOpen",
            "type": "u64"
          },
          {
            "name": "marketClose",
            "type": "u64"
          },
          {
            "name": "factsHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          }
        ]
      }
    },
    {
      "name": "dayPosted",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "day",
            "type": "pubkey"
          },
          {
            "name": "index",
            "type": "u32"
          },
          {
            "name": "reaction",
            "type": "u8"
          },
          {
            "name": "solOpen",
            "type": "u64"
          },
          {
            "name": "solClose",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "edition",
      "docs": [
        "One limited edition and the rules it was sold under. The split, the payee of",
        "the help share and the deadlines can't change after creation."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "id",
            "type": "u64"
          },
          {
            "name": "studio",
            "docs": [
              "Receives the production share when the edition fills, and the reserve at the end."
            ],
            "type": "pubkey"
          },
          {
            "name": "deliveryPayee",
            "docs": [
              "Receives the help share once the delivery is proven. Fixed at creation."
            ],
            "type": "pubkey"
          },
          {
            "name": "price",
            "docs": [
              "Price of one piece in the mint's base units. Always production + help + reserve."
            ],
            "type": "u64"
          },
          {
            "name": "productionShare",
            "type": "u64"
          },
          {
            "name": "helpShare",
            "type": "u64"
          },
          {
            "name": "reserveShare",
            "type": "u64"
          },
          {
            "name": "minPieces",
            "type": "u32"
          },
          {
            "name": "maxPieces",
            "type": "u32"
          },
          {
            "name": "sold",
            "type": "u32"
          },
          {
            "name": "refunded",
            "type": "u32"
          },
          {
            "name": "helpReturned",
            "type": "u32"
          },
          {
            "name": "reservePaid",
            "docs": [
              "Total paid out of the reserve to buyers (for lost or damaged pieces)."
            ],
            "type": "u64"
          },
          {
            "name": "deadline",
            "docs": [
              "Pre-orders close at this time."
            ],
            "type": "i64"
          },
          {
            "name": "deliveryDeadline",
            "docs": [
              "Proof of the delivery must be posted by this time, or the help share goes back."
            ],
            "type": "i64"
          },
          {
            "name": "reviewSecs",
            "docs": [
              "How long proof stays public before the help share can be released."
            ],
            "type": "u32"
          },
          {
            "name": "proofPostedAt",
            "type": "i64"
          },
          {
            "name": "stage",
            "type": {
              "defined": {
                "name": "stage"
              }
            }
          },
          {
            "name": "help",
            "type": {
              "defined": {
                "name": "helpState"
              }
            }
          },
          {
            "name": "termsHash",
            "docs": [
              "sha256 of the edition's published terms: the art, the delivery and the split."
            ],
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "proofHash",
            "docs": [
              "sha256 of the delivery film."
            ],
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "uri",
            "type": "string"
          },
          {
            "name": "proofUri",
            "type": "string"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "vaultBump",
            "type": "u8"
          },
          {
            "name": "helpVaultBump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "editionArgs",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "studio",
            "type": "pubkey"
          },
          {
            "name": "deliveryPayee",
            "type": "pubkey"
          },
          {
            "name": "price",
            "type": "u64"
          },
          {
            "name": "productionShare",
            "type": "u64"
          },
          {
            "name": "helpShare",
            "type": "u64"
          },
          {
            "name": "reserveShare",
            "type": "u64"
          },
          {
            "name": "minPieces",
            "type": "u32"
          },
          {
            "name": "maxPieces",
            "type": "u32"
          },
          {
            "name": "deadline",
            "type": "i64"
          },
          {
            "name": "deliveryDeadline",
            "type": "i64"
          },
          {
            "name": "reviewSecs",
            "type": "u32"
          },
          {
            "name": "termsHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "uri",
            "type": "string"
          }
        ]
      }
    },
    {
      "name": "editionCreated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "edition",
            "type": "pubkey"
          },
          {
            "name": "id",
            "type": "u64"
          },
          {
            "name": "price",
            "type": "u64"
          },
          {
            "name": "helpShare",
            "type": "u64"
          },
          {
            "name": "minPieces",
            "type": "u32"
          },
          {
            "name": "maxPieces",
            "type": "u32"
          },
          {
            "name": "deadline",
            "type": "i64"
          },
          {
            "name": "deliveryDeadline",
            "type": "i64"
          },
          {
            "name": "termsHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          }
        ]
      }
    },
    {
      "name": "foil",
      "docs": [
        "One day's card in foil, numbered in the order they sold."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "day",
            "type": "u32"
          },
          {
            "name": "number",
            "type": "u32"
          },
          {
            "name": "paid",
            "type": "u64"
          },
          {
            "name": "boughtAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "foilBought",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "foil",
            "type": "pubkey"
          },
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "index",
            "type": "u32"
          },
          {
            "name": "number",
            "type": "u32"
          },
          {
            "name": "paid",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "helpReleased",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "edition",
            "type": "pubkey"
          },
          {
            "name": "payee",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "helpReturned",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "edition",
            "type": "pubkey"
          },
          {
            "name": "receipt",
            "type": "pubkey"
          },
          {
            "name": "buyer",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "helpState",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "locked"
          },
          {
            "name": "proven"
          },
          {
            "name": "released"
          },
          {
            "name": "returning"
          }
        ]
      }
    },
    {
      "name": "preordered",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "edition",
            "type": "pubkey"
          },
          {
            "name": "receipt",
            "type": "pubkey"
          },
          {
            "name": "buyer",
            "type": "pubkey"
          },
          {
            "name": "firstNumber",
            "type": "u32"
          },
          {
            "name": "pieces",
            "type": "u32"
          },
          {
            "name": "paid",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "proofPosted",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "edition",
            "type": "pubkey"
          },
          {
            "name": "proofHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "releasableAt",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "proofRejected",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "edition",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "receipt",
      "docs": [
        "One purchase: a run of numbered pieces in one edition."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "edition",
            "type": "pubkey"
          },
          {
            "name": "buyer",
            "type": "pubkey"
          },
          {
            "name": "firstNumber",
            "docs": [
              "The piece numbers are first_number ..= first_number + pieces - 1."
            ],
            "type": "u32"
          },
          {
            "name": "pieces",
            "type": "u32"
          },
          {
            "name": "paid",
            "type": "u64"
          },
          {
            "name": "reservedAt",
            "type": "i64"
          },
          {
            "name": "refunded",
            "type": "bool"
          },
          {
            "name": "helpReturned",
            "type": "bool"
          },
          {
            "name": "fulfilled",
            "type": "bool"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "refunded",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "edition",
            "type": "pubkey"
          },
          {
            "name": "receipt",
            "type": "pubkey"
          },
          {
            "name": "buyer",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "reservePaid",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "edition",
            "type": "pubkey"
          },
          {
            "name": "to",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "settled",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "edition",
            "type": "pubkey"
          },
          {
            "name": "filled",
            "type": "bool"
          },
          {
            "name": "sold",
            "type": "u32"
          },
          {
            "name": "productionPaid",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "stage",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "open"
          },
          {
            "name": "failed"
          },
          {
            "name": "inProduction"
          },
          {
            "name": "redeemable"
          },
          {
            "name": "complete"
          }
        ]
      }
    },
    {
      "name": "stageAdvanced",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "edition",
            "type": "pubkey"
          },
          {
            "name": "stage",
            "type": "u8"
          }
        ]
      }
    }
  ]
};
