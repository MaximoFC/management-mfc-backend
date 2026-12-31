import mongoose from "mongoose";

const bikeSchema = new mongoose.Schema({
    brand: {
        type: String,
        required: true,
        trim: true
    },
    // Obligatorio en bicis, opcional en partes sueltas (lo valida el controlador)
    model: {
        type: String,
        trim: true
    },
    // Con valor: es una parte suelta (amortiguador, motor...) y no una bici completa.
    // Comparte colección para tener el mismo historial, presupuestos y garantías.
    component_type: {
        type: String,
        trim: true
    },
    color: {
        type: String,
        trim: true
    },
    serialNumber: {
        type: String,
        unique: true,
        sparse: true,
        trim: true
    },
    current_owner_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Client',
        required: true
    },
    active: {
        type: Boolean,
        default: true
    },
    ownership_history: [
        {
            client_id: {type: mongoose.Schema.Types.ObjectId, ref: 'Client'},
            from: { type: Date },
            to: { type: Date }
        }
    ]
}, {
    timestamps: true
});

bikeSchema.index({ current_owner_id: 1 });

export default mongoose.model('Bike', bikeSchema);