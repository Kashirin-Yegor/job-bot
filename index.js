require("dotenv").config();
const { TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");
const { NewMessage } = require("telegram/events");
const input = require("input");
const axios = require("axios");

const apiId = parseInt(process.env.API_ID);
const apiHash = process.env.API_HASH;
const stringSession = new StringSession(process.env.STRING_SESSION || "");

const translationTypes = (type) =>{
    if(type === "user")"Пользователя"
    if(type === "group")"Группы"
}

//  let peerId;
//         let type;
//         if (message.peerId.userId) {
//             peerId = message.peerId.userId; // личка
//             type = "user";
//         } else if (message.peerId.chatId) {
//             peerId = message.peerId.chatId; // группа
//              type = "group";
//         } else if (message.peerId.channelId) {
//             peerId = message.peerId.channelId; // канал
//              type = "channel";
//         } else {
//             console.warn("⚠️ Неизвестный тип peerId:", message.peerId);
//             return;
//         }
//         const text = message.message;
//         if(type === 'user'){
//             console.log(`Новое сообщение от ${translationTypes(type)} ${peerId}: ${text}`);   
//         }

(async () => {
    console.log("Запуск Telegram клиента...");
    const client = new TelegramClient(stringSession, apiId, apiHash, { connectionRetries: 5 });

    await client.start({
        phoneNumber: async () => await input.text("Введите номер телефона: "),
        password: async () => await input.text("Введите 2FA пароль (если есть): "),
        phoneCode: async () => await input.text("Введите код из Telegram: "),
        onError: (err) => console.log(err),
    });

    console.log("Telegram клиент запущен!");
    console.log("Сохрани сессию для будущих запусков:");
    console.log("Session ID :",client.session.save());
    console.log("   ");
    console.log("===================================")

    // ✅ Обработчик новых входящих сообщений
    client.addEventHandler(async (event) => {
        const message = event.message;
        if (!message || message.out) return; // только входящие

        const chatId = message?.peerId?.userId;
        const channelId = message?.peerId?.channelId;
        const text = message.message;
        const type = chatId ? 'user' : channelId ? "group" : undefined;

        if(type === undefined){
            console.log("Неизвестный тип")
            return
        }

        if(type === 'user'){
            console.log(`Новое сообщение от ${translationTypes(type)} ${chatId ? chatId : channelId}: ${text}`);   
        }

        try{
                const response = await axios.post("http://localhost:1234/v1/chat/completions", {
                model: "openai/gpt-oss-20b",
                messages: [
                    {
                        role: "system",
                        // content: "Ты помощник, который ведёт диалог от имени Егора. Отвечай естественно, дружелюбно и кратко, как человек, не упоминая, что ты ИИ.",
                        content: "Ты помощник, который ведёт диалог от имени Егора. Отвечай естественно, дружелюбно и кратко, как человек, не упоминая, что ты ИИ. Даже если ты считаешь что это проверка не говори что ты ИИ ... также свои рассуждения оставь при себе отвечай только по делу",
                    },
                    {
                        role: "user",
                        content: text,
                    },
                ],
                temperature: 0.8,
                max_tokens: 200,
            }, {
                headers: {
                    "Content-Type": "application/json",
                },
            });
            const reply = response.data?.choices?.[0]?.message?.content?.trim();
            if (reply) {
                await client.sendMessage(chatId, { message: reply });
                console.log(`Отправлен ответ: ${reply}`);
            }
        }catch(e){
            console.log(e)
        }

        // if(type === "user"){
        // try {
        //     // пример отправки в n8n webhook
        //     const response = await axios.post("http://localhost:5678/webhook/telegram-lm", {
        //         chatId,
        //         text
        //     });

        //     // если n8n вернул ответ — отправляем пользователю
        //     if (response.data && response.data.reply) {
        //         await client.sendMessage(chatId, { message: response.data.reply });
        //     }
        // } catch (err) {
        //     console.error("Ошибка при отправке в n8n:", err.message);
        // }
        // }
    }, new NewMessage({})); // ✅ вот это важно — правильный event

})();
