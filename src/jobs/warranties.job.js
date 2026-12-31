import cron from "node-cron";
import Budget from "../models/budget.model.js";
import Notification from "../models/notification.model.js";

cron.schedule("0 0 * * *", async () => {
    console.log("Verificando garantías...");
    const notificationsToCreate = [];
    let expiredCount = 0;

    try {
        const now = new Date();

        const budgets = await Budget.find({ "services.warranty.status": "activa" })
            .populate({
                path: "bike_id",
                select: "brand model component_type color serialNumber current_owner_id",
                populate: { path: "current_owner_id", select: "name surname" }
            });

        const budgetsToSave = [];

        for (const budget of budgets) {
            let modified = false;
            const bike = budget.bike_id;
            const owner = bike?.current_owner_id;

            // Si falta info crítica, lo saltamos
            if (!bike || !owner) {
                console.warn(`Presupuesto ${budget._id} con datos incompletos (bicicleta o dueño faltante)`);
                continue;
            }

            const item = [bike.component_type ? `la parte ${bike.component_type}` : "la bicicleta", bike.brand, bike.model]
                .filter(Boolean).join(" ");

            for (const service of budget.services) {
                const warranty = service.warranty;
                if (warranty?.status === "activa") {
                    
                    // 1. Expirar si ya terminó el período de garantía
                    if (warranty.endDate && warranty.endDate < now) {
                        warranty.status = "expirada";
                        modified = true;
                        expiredCount++;
                        continue;
                    }

                    // 2. Revisar cada checkup
                    if (warranty.checkups?.length) {
                        for (const check of warranty.checkups) {
                            // 2a. Notificación una semana antes
                            const oneWeekBefore = new Date(check.date);
                            oneWeekBefore.setDate(oneWeekBefore.getDate() - 7);

                            if (!check.completed && !check.notified && now >= oneWeekBefore && now < check.date) {
                                notificationsToCreate.push({
                                    type: "reminder",
                                    message_body: `El servicio de ${service.name} de ${item} del cliente ${owner.name} ${owner.surname} necesita revisión de garantía en una semana.`,
                                    budget_id: budget._id,
                                    service_id: service.service_id,
                                });
                                check.notified = true;
                                modified = true;
                            }

                            // 2b. Expirar garantía si pasó la fecha y no se completó
                            if (now > check.date && !check.completed) {
                                warranty.status = "expirada";
                                modified = true;
                                expiredCount++;
                                break;
                            }
                        }
                    }
                }
            }

            if (modified) budgetsToSave.push(budget.save());
        }

        if (budgetsToSave.length) await Promise.all(budgetsToSave);

        if (notificationsToCreate.length) await Notification.insertMany(notificationsToCreate);     

        console.log(`Revisadas: ${budgets.length}, Expiradas: ${expiredCount}, Notificaciones nuevas: ${notificationsToCreate.length}`);
    } catch (error) {
        console.error("Warranty cron error", error);
    }
}, { timezone: "America/Argentina/Buenos_Aires" })
