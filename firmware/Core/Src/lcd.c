
#include "lcd.h"
#include "i2c.h"
#include <string.h>
#include <stdint.h>

#define LCD_ADDRESS       (0x27 << 1)
#define LCD_BACKLIGHT     0x08
#define LCD_ENABLE        0x04
#define LCD_RS            0x01

static HAL_StatusTypeDef LCD_ExpanderWrite(uint8_t data)
{
    return HAL_I2C_Master_Transmit(
        &hi2c1,
        LCD_ADDRESS,
        &data,
        1,
        100
    );
}

uint8_t LCD_CheckConnection(void)
{
    return (HAL_I2C_IsDeviceReady(
        &hi2c1,
        LCD_ADDRESS,
        3,
        100
    ) == HAL_OK);
}

static void LCD_PulseEnable(uint8_t data)
{
    LCD_ExpanderWrite(data | LCD_ENABLE);
    HAL_Delay(1);

    LCD_ExpanderWrite(data & ~LCD_ENABLE);
    HAL_Delay(1);
}

static void LCD_Write4Bits(uint8_t data)
{
    LCD_ExpanderWrite(data | LCD_BACKLIGHT);
    LCD_PulseEnable(data | LCD_BACKLIGHT);
}

static void LCD_Send(uint8_t value, uint8_t mode)
{
    uint8_t high = value & 0xF0;
    uint8_t low = (value << 4) & 0xF0;

    LCD_Write4Bits(high | mode);
    LCD_Write4Bits(low | mode);
}

static void LCD_Command(uint8_t command)
{
    LCD_Send(command, 0);
}

static void LCD_Data(uint8_t data)
{
    LCD_Send(data, LCD_RS);
}

HAL_StatusTypeDef LCD_Init(void)
{
    HAL_Delay(50);

    LCD_Write4Bits(0x30);
    HAL_Delay(5);

    LCD_Write4Bits(0x30);
    HAL_Delay(5);

    LCD_Write4Bits(0x30);
    HAL_Delay(1);

    LCD_Write4Bits(0x20);
    HAL_Delay(1);

    LCD_Command(0x28);
    LCD_Command(0x08);

    LCD_Command(0x01);
    HAL_Delay(5);

    LCD_Command(0x06);
    LCD_Command(0x0C);

    return HAL_OK;
}

void LCD_Clear(void)
{
    LCD_Command(0x01);
    HAL_Delay(5);
}

void LCD_SetCursor(uint8_t row, uint8_t column)
{
    if (column > 15)
        column = 15;

    uint8_t address = (row == 0) ? 0x80 : 0xC0;

    address += column;

    LCD_Command(address);
}

void LCD_Print(char *text)
{
    while (*text)
    {
        LCD_Data((uint8_t)*text);
        text++;
    }
}

void LCD_Display(char *line1, char *line2)
{
    char buffer[17];

    // Clear previous text before displaying new information
    LCD_Clear();

    // Display first line
    memset(buffer, ' ', 16);
    buffer[16] = '\0';

    strncpy(buffer, line1, 16);

    LCD_SetCursor(0, 0);
    LCD_Print(buffer);

    // Display second line
    memset(buffer, ' ', 16);
    buffer[16] = '\0';

    strncpy(buffer, line2, 16);

    LCD_SetCursor(1, 0);
    LCD_Print(buffer);
}
