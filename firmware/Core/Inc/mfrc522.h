
#ifndef MFRC522_H
#define MFRC522_H

#include "main.h"

void MFRC522_Init(void);
uint8_t MFRC522_GetVersion(void);
uint8_t MFRC522_ReadUID(uint8_t uid[4]);

#endif
