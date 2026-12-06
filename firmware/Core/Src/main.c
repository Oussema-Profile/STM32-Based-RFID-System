
/* USER CODE BEGIN Header */
/**
  ******************************************************************************
  * @file           : main.c
  * @brief          : RFID Tool Cabinet Integrated Application
  ******************************************************************************
  */
/* USER CODE END Header */

#include "main.h"
#include "i2c.h"
#include "spi.h"
#include "tim.h"
#include "usart.h"
#include "gpio.h"
#include "mfrc522.h"
#include "lcd.h"

#include <string.h>
#include <stdint.h>
#include <stdio.h>

/* USER CODE BEGIN PD */

#define SERVO_LOCK_POSITION       1000
#define SERVO_UNLOCK_POSITION     1500
#define CABINET_ACCESS_TIME       30000U

/* USER CODE END PD */

/* USER CODE BEGIN 0 */

/* Registered user RFID cards */

static const uint8_t authorized_cards[][4] =
{
    {0x88, 0x04, 0x4B, 0x80},  /* Line Manager */
    {0xB4, 0x68, 0x22, 0x07},  /* Maintenance */
    {0x88, 0x04, 0x96, 0x5A}   /* Operator */
};

/* Full names */

static char user_names[][17] =
{
    "OUSSEMA ELLOUMI",
    "OUMAIMA MEDNINI",
    "IMEN KHMIRI"
};

/* Job positions */

static char user_positions[][17] =
{
    "LINE MANAGER",
    "MAINTENANCE",
    "OPERATOR"
};

/* Registered tool RFID tags */

static const uint8_t tool_cards[][4] =
{
    {0x88, 0x04, 0x10, 0x01},  /* TOOL-0001 */
    {0x88, 0x04, 0xFD, 0xBB}   /* TOOL-0002 */
};

#define AUTHORIZED_CARD_COUNT \
    (sizeof(authorized_cards) / sizeof(authorized_cards[0]))

#define TOOL_CARD_COUNT \
    (sizeof(tool_cards) / sizeof(tool_cards[0]))

static uint8_t cabinet_unlocked = 0;
static uint8_t card_latched = 0;
static uint32_t unlock_timestamp = 0;


/* Send text through USART1 */

static void UART_SendText(const char *text)
{
    HAL_UART_Transmit(
        &huart1,
        (uint8_t *)text,
        (uint16_t)strlen(text),
        1000
    );
}


/* Send RFID UID to Python controller */

static void UART_SendUID(const char *event, uint8_t uid[4])
{
    char message[40];

    snprintf(
        message,
        sizeof(message),
        "%s:%02X%02X%02X%02X\r\n",
        event,
        uid[0],
        uid[1],
        uid[2],
        uid[3]
    );

    UART_SendText(message);
}


/* Receive response from Python controller */

static uint8_t UART_ReceiveResponse(char *response, uint16_t size)
{
    uint8_t character;
    uint16_t index = 0;

    uint32_t start = HAL_GetTick();

    if (size == 0)
    {
        return 0;
    }

    while ((HAL_GetTick() - start) < 3000U)
    {
        if (HAL_UART_Receive(
                &huart1,
                &character,
                1,
                10
            ) == HAL_OK)
        {
            if (character == '\n')
            {
                response[index] = '\0';
                return 1;
            }

            if (character != '\r' && index < size - 1)
            {
                response[index++] = (char)character;
            }
        }
    }

    response[index] = '\0';
    return 0;
}


/* Check authorized user */

static int UID_IsAuthorized(uint8_t uid[4])
{
    for (uint8_t i = 0; i < AUTHORIZED_CARD_COUNT; i++)
    {
        if (memcmp(uid, authorized_cards[i], 4) == 0)
        {
            return (int)i;
        }
    }

    return -1;
}


/* Check registered tool */

static int UID_IsTool(uint8_t uid[4])
{
    for (uint8_t i = 0; i < TOOL_CARD_COUNT; i++)
    {
        if (memcmp(uid, tool_cards[i], 4) == 0)
        {
            return (int)i;
        }
    }

    return -1;
}


/* Buzzer feedback */

static void Buzzer_Beep(uint32_t duration)
{
    HAL_GPIO_WritePin(
        BUZZER_GPIO_Port,
        BUZZER_Pin,
        GPIO_PIN_SET
    );

    HAL_Delay(duration);

    HAL_GPIO_WritePin(
        BUZZER_GPIO_Port,
        BUZZER_Pin,
        GPIO_PIN_RESET
    );
}


/* Lock cabinet */

static void Cabinet_Lock(void)
{
    __HAL_TIM_SET_COMPARE(
        &htim2,
        TIM_CHANNEL_1,
        SERVO_LOCK_POSITION
    );

    HAL_Delay(300);

    HAL_GPIO_WritePin(
        LED_RED_GPIO_Port,
        LED_RED_Pin,
        GPIO_PIN_SET
    );

    HAL_GPIO_WritePin(
        LED_GREEN_GPIO_Port,
        LED_GREEN_Pin,
        GPIO_PIN_RESET
    );

    HAL_GPIO_WritePin(
        BUZZER_GPIO_Port,
        BUZZER_Pin,
        GPIO_PIN_RESET
    );

    cabinet_unlocked = 0;

    LCD_Display("CABINET LOCKED", "Scan your badge");

    UART_SendText("CABINET LOCKED\r\n");
}


/* Unlock cabinet */

static void Cabinet_Unlock(void)
{
    __HAL_TIM_SET_COMPARE(
        &htim2,
        TIM_CHANNEL_1,
        SERVO_UNLOCK_POSITION
    );

    HAL_Delay(300);

    HAL_GPIO_WritePin(
        LED_RED_GPIO_Port,
        LED_RED_Pin,
        GPIO_PIN_RESET
    );

    HAL_GPIO_WritePin(
        LED_GREEN_GPIO_Port,
        LED_GREEN_Pin,
        GPIO_PIN_SET
    );

    cabinet_unlocked = 1;

    unlock_timestamp = HAL_GetTick();

    Buzzer_Beep(150);
}


/* Display transaction result */

static void Display_Result(const char *response)
{
    if (strcmp(response, "RESULT:CHECKOUT_SUCCESS") == 0)
    {
        LCD_Display("CHECKOUT SUCCESS", "Tool assigned");
        Buzzer_Beep(150);
    }
    else if (strcmp(response, "RESULT:RETURN_SUCCESS") == 0)
    {
        LCD_Display("RETURN SUCCESS", "Tool returned");
        Buzzer_Beep(150);
    }
    else if (strcmp(response, "RESULT:MAINTENANCE_COMPLETED") == 0)
    {
        LCD_Display("MAINTENANCE DONE", "Tool available");
        Buzzer_Beep(150);
    }
    else if (strcmp(response, "USER:AUTHORIZED") == 0)
    {
        LCD_Display("USER AUTHORIZED", "Scan your tool");
    }
    else if (strncmp(response, "RESULT:REJECTED:", 16) == 0)
    {
        LCD_Display("ACCESS REJECTED", "Operation denied");
        Buzzer_Beep(500);
    }
    else
    {
        LCD_Display("PC RESPONSE", "Unknown result");
    }
}


/* Process scanned RFID card */

static void Process_RFID(uint8_t uid[4])
{
    int user_index;
    int tool_index;

    char response[80];

    /* Check user badge */

    user_index = UID_IsAuthorized(uid);

    if (user_index >= 0)
    {
        LCD_Display(
            user_names[user_index],
            user_positions[user_index]
        );

        /* Send employee UID to Python */

        UART_SendUID("USER_UID", uid);

        /* Wait for database authorization */

        if (UART_ReceiveResponse(response, sizeof(response)))
        {
            if (strcmp(response, "USER:AUTHORIZED") == 0)
            {
                Display_Result(response);
                Cabinet_Unlock();
            }
            else
            {
                Cabinet_Lock();
                Display_Result(response);
            }
        }
        else
        {
            Cabinet_Lock();
            LCD_Display("PC NOT RESPONDING", "Access denied");
            Buzzer_Beep(500);
        }

        return;
    }

    /* Check tool RFID */

    tool_index = UID_IsTool(uid);

    if (tool_index >= 0)
    {
        /* Tool scan allowed only while cabinet is unlocked */

        if (!cabinet_unlocked)
        {
            LCD_Display("CABINET LOCKED", "Scan your badge");
            UART_SendText("TOOL SCAN REJECTED: CABINET LOCKED\r\n");
            Buzzer_Beep(300);
            return;
        }

        if (tool_index == 0)
        {
            LCD_Display("TOOL DETECTED", "TOOL-0001");
        }
        else
        {
            LCD_Display("TOOL DETECTED", "TOOL-0002");
        }

        /* Send tool UID to Python */

        UART_SendUID("TOOL_UID", uid);

        /* Wait for database transaction result */

        if (UART_ReceiveResponse(response, sizeof(response)))
        {
            Display_Result(response);
        }
        else
        {
            LCD_Display("PC NOT RESPONDING", "Check connection");
            UART_SendText("PYTHON RESPONSE TIMEOUT\r\n");
        }

        return;
    }

    /* Unknown card */

    LCD_Display("ACCESS DENIED", "Unknown card");

    UART_SendText("ACCESS DENIED: UNKNOWN CARD\r\n");

    Buzzer_Beep(500);
}

/* USER CODE END 0 */


/* System Clock Configuration */

void SystemClock_Config(void)
{
    RCC_OscInitTypeDef RCC_OscInitStruct = {0};
    RCC_ClkInitTypeDef RCC_ClkInitStruct = {0};

    if (HAL_PWREx_ControlVoltageScaling(
            PWR_REGULATOR_VOLTAGE_SCALE1) != HAL_OK)
    {
        Error_Handler();
    }

    RCC_OscInitStruct.OscillatorType = RCC_OSCILLATORTYPE_MSI;
    RCC_OscInitStruct.MSIState = RCC_MSI_ON;
    RCC_OscInitStruct.MSICalibrationValue = 0;
    RCC_OscInitStruct.MSIClockRange = RCC_MSIRANGE_6;

    RCC_OscInitStruct.PLL.PLLState = RCC_PLL_ON;
    RCC_OscInitStruct.PLL.PLLSource = RCC_PLLSOURCE_MSI;
    RCC_OscInitStruct.PLL.PLLM = 1;
    RCC_OscInitStruct.PLL.PLLN = 40;
    RCC_OscInitStruct.PLL.PLLP = RCC_PLLP_DIV7;
    RCC_OscInitStruct.PLL.PLLQ = RCC_PLLQ_DIV2;
    RCC_OscInitStruct.PLL.PLLR = RCC_PLLR_DIV2;

    if (HAL_RCC_OscConfig(&RCC_OscInitStruct) != HAL_OK)
    {
        Error_Handler();
    }

    RCC_ClkInitStruct.ClockType =
        RCC_CLOCKTYPE_HCLK |
        RCC_CLOCKTYPE_SYSCLK |
        RCC_CLOCKTYPE_PCLK1 |
        RCC_CLOCKTYPE_PCLK2;

    RCC_ClkInitStruct.SYSCLKSource = RCC_SYSCLKSOURCE_PLLCLK;
    RCC_ClkInitStruct.AHBCLKDivider = RCC_SYSCLK_DIV1;
    RCC_ClkInitStruct.APB1CLKDivider = RCC_HCLK_DIV1;
    RCC_ClkInitStruct.APB2CLKDivider = RCC_HCLK_DIV1;

    if (HAL_RCC_ClockConfig(
            &RCC_ClkInitStruct,
            FLASH_LATENCY_4) != HAL_OK)
    {
        Error_Handler();
    }
}


/* Main Application */

int main(void)
{
    uint8_t uid[4];

    HAL_Init();

    SystemClock_Config();

    MX_GPIO_Init();
    MX_I2C1_Init();
    MX_SPI1_Init();
    MX_USART1_UART_Init();
    MX_TIM2_Init();

    UART_SendText("\r\nSTM32 TOOL CABINET STARTING\r\n");

    /* Initialize LCD */

    if (LCD_CheckConnection())
    {
        if (LCD_Init() == HAL_OK)
        {
            UART_SendText("LCD READY\r\n");
        }
        else
        {
            UART_SendText("LCD INITIALIZATION ERROR\r\n");
        }
    }
    else
    {
        UART_SendText("LCD CONNECTION ERROR\r\n");
    }

    /* Initialize RFID reader */

    MFRC522_Init();

    uint8_t version = MFRC522_GetVersion();

    if (version == 0x00 || version == 0xFF)
    {
        UART_SendText("RFID READER ERROR\r\n");
    }
    else
    {
        UART_SendText("RFID READER READY\r\n");
    }

    /* Start servo PWM */

    if (HAL_TIM_PWM_Start(&htim2, TIM_CHANNEL_1) != HAL_OK)
    {
        Error_Handler();
    }

    /* Initial cabinet state */

    Cabinet_Lock();

    UART_SendText("SYSTEM READY\r\n");

    /* Main loop */

    while (1)
    {
        if (MFRC522_ReadUID(uid))
        {
            if (!card_latched)
            {
                card_latched = 1;
                Process_RFID(uid);
            }
        }
        else
        {
            card_latched = 0;
        }

        /* Automatic cabinet relocking */

        if (cabinet_unlocked)
        {
            if ((HAL_GetTick() - unlock_timestamp)
                    >= CABINET_ACCESS_TIME)
            {
                Cabinet_Lock();
            }
        }

        HAL_Delay(20);
    }
}


/* Error Handler */

void Error_Handler(void)
{
    __disable_irq();

    while (1)
    {
    }
}


#ifdef USE_FULL_ASSERT

void assert_failed(uint8_t *file, uint32_t line)
{
    (void)file;
    (void)line;
}

#endif
