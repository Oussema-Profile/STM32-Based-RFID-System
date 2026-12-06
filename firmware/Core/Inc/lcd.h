
#ifndef LCD_H
#define LCD_H

#include "main.h"

uint8_t LCD_CheckConnection(void);
HAL_StatusTypeDef LCD_Init(void);
void LCD_Clear(void);
void LCD_SetCursor(uint8_t row, uint8_t column);
void LCD_Print(char *text);
void LCD_Display(char *line1, char *line2);

#endif
