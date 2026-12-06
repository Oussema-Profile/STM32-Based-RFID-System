
#include "mfrc522.h"
#include "spi.h"
#include "gpio.h"

#define RFID_CS_LOW()  HAL_GPIO_WritePin(RFID_CS_GPIO_Port, RFID_CS_Pin, GPIO_PIN_RESET)
#define RFID_CS_HIGH() HAL_GPIO_WritePin(RFID_CS_GPIO_Port, RFID_CS_Pin, GPIO_PIN_SET)

#define CommandReg       0x01
#define ComIrqReg        0x04
#define ErrorReg         0x06
#define FIFODataReg      0x09
#define FIFOLevelReg     0x0A
#define ControlReg       0x0C
#define BitFramingReg    0x0D
#define ModeReg          0x11
#define TxControlReg     0x14
#define TxASKReg         0x15
#define TModeReg         0x2A
#define TPrescalerReg    0x2B
#define TReloadRegH      0x2C
#define TReloadRegL      0x2D
#define VersionReg       0x37

#define PCD_Idle         0x00
#define PCD_Transceive   0x0C
#define PCD_SoftReset    0x0F

static void RFID_WriteRegister(uint8_t reg, uint8_t value)
{
    uint8_t tx[2];

    tx[0] = (reg << 1) & 0x7E;
    tx[1] = value;

    RFID_CS_LOW();
    HAL_SPI_Transmit(&hspi1, tx, 2, 100);
    RFID_CS_HIGH();
}

static uint8_t RFID_ReadRegister(uint8_t reg)
{
    uint8_t tx[2];
    uint8_t rx[2];

    tx[0] = ((reg << 1) & 0x7E) | 0x80;
    tx[1] = 0x00;

    rx[0] = 0;
    rx[1] = 0;

    RFID_CS_LOW();
    HAL_SPI_TransmitReceive(&hspi1, tx, rx, 2, 100);
    RFID_CS_HIGH();

    return rx[1];
}

void MFRC522_Init(void)
{
    HAL_GPIO_WritePin(RFID_RST_GPIO_Port,
                      RFID_RST_Pin, GPIO_PIN_SET);

    HAL_Delay(50);

    RFID_WriteRegister(CommandReg, PCD_SoftReset);
    HAL_Delay(50);

    RFID_WriteRegister(TModeReg, 0x8D);
    RFID_WriteRegister(TPrescalerReg, 0x3E);
    RFID_WriteRegister(TReloadRegL, 30);
    RFID_WriteRegister(TReloadRegH, 0);

    RFID_WriteRegister(TxASKReg, 0x40);
    RFID_WriteRegister(ModeReg, 0x3D);

    uint8_t value = RFID_ReadRegister(TxControlReg);

    if ((value & 0x03) != 0x03)
    {
        RFID_WriteRegister(TxControlReg, value | 0x03);
    }
}

uint8_t MFRC522_GetVersion(void)
{
    return RFID_ReadRegister(VersionReg);
}

static uint8_t RFID_Transceive(
    uint8_t *sendData,
    uint8_t sendLength,
    uint8_t *receiveData,
    uint8_t *receiveLength,
    uint8_t txLastBits)
{
    RFID_WriteRegister(CommandReg, PCD_Idle);
    RFID_WriteRegister(ComIrqReg, 0x7F);
    RFID_WriteRegister(FIFOLevelReg, 0x80);

    for (uint8_t i = 0; i < sendLength; i++)
    {
        RFID_WriteRegister(FIFODataReg, sendData[i]);
    }

    RFID_WriteRegister(BitFramingReg, txLastBits);
    RFID_WriteRegister(CommandReg, PCD_Transceive);

    RFID_WriteRegister(BitFramingReg, txLastBits | 0x80);

    uint8_t irq = 0;
    uint8_t completed = 0;

    for (uint16_t i = 0; i < 100; i++)
    {
        irq = RFID_ReadRegister(ComIrqReg);

        if (irq & 0x30)
        {
            completed = 1;
            break;
        }

        if (irq & 0x01)
            return 0;

        HAL_Delay(1);
    }

    RFID_WriteRegister(BitFramingReg, txLastBits);

    if (!completed)
        return 0;
    if (RFID_ReadRegister(ErrorReg) & 0x1B)
        return 0;

    uint8_t count = RFID_ReadRegister(FIFOLevelReg);

    if (count > *receiveLength)
        return 0;

    *receiveLength = count;

    for (uint8_t i = 0; i < count; i++)
    {
        receiveData[i] = RFID_ReadRegister(FIFODataReg);
    }

    return 1;
}

uint8_t MFRC522_ReadUID(uint8_t uid[4])
{
    uint8_t command;
    uint8_t response[5];
    uint8_t responseLength;

    // Request a card (REQA)
    command = 0x26;
    responseLength = 2;

    if (!RFID_Transceive(
            &command, 1,
            response, &responseLength, 7))
    {
        return 0;
    }

    if (responseLength != 2)
        return 0;

    // Anticollision command for a 4-byte UID
    uint8_t anticollision[2] = {0x93, 0x20};
    responseLength = 5;

    if (!RFID_Transceive(
            anticollision, 2,
            response, &responseLength, 0))
    {
        return 0;
    }

    if (responseLength != 5)
        return 0;

    // Verify the UID block check character
    if ((uint8_t)(response[0] ^ response[1] ^
                  response[2] ^ response[3]) != response[4])
    {
        return 0;
    }

    for (uint8_t i = 0; i < 4; i++)
    {
        uid[i] = response[i];
    }

    return 1;
}
