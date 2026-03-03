export const SCENARIOS = {
    SN001: {
        label: 'Standard Rate → Registered',
        saleType: 'Goods at standard rate (default)',
        buyerReg: 'Registered',
        needs3rdSchedule: false,
        defaultRate: '18%',
        description: 'Goods at Standard Rate to Registered Buyers',
    },
    SN002: {
        label: 'Standard Rate → Unregistered',
        saleType: 'Goods at standard rate (default)',
        buyerReg: 'Unregistered',
        needs3rdSchedule: false,
        defaultRate: '18%',
        description: 'Goods at Standard Rate to Unregistered Buyers',
    },
    SN008: {
        label: '3rd Schedule Goods',
        saleType: '3rd Schedule Goods',
        buyerReg: 'Unregistered',
        needs3rdSchedule: true,
        defaultRate: '18%',
        description: 'Sale of 3rd Schedule Goods',
    },
    SN026: {
        label: 'End Consumer (Standard)',
        saleType: 'Goods at standard rate (default)',
        buyerReg: 'Unregistered',
        needs3rdSchedule: false,
        defaultRate: '18%',
        description: 'Sale to End Consumer by Retailers',
    },
    SN027: {
        label: 'End Consumer (3rd Schedule)',
        saleType: '3rd Schedule Goods',
        buyerReg: 'Unregistered',
        needs3rdSchedule: true,
        defaultRate: '18%',
        description: 'Sale to End Consumer by Retailers (3rd Schedule)',
    },
    SN028: {
        label: 'End Consumer (Reduced Rate)',
        saleType: 'Goods at Reduced Rate',
        buyerReg: 'Unregistered',
        needs3rdSchedule: false,
        defaultRate: '1%',
        description: 'Sale to End Consumer by Retailers (Reduced Rate)',
    },
};

export const PROVINCES = [
    'Punjab', 'Sindh', 'KPK', 'Balochistan', 'Islamabad',
    'AJK', 'FATA', 'Gilgit Baltistan',
];

export const SELLER = {
    name: "Ahmad & Co",
    tagline: "General Order Suppliers",
    owner: "Ahmad Abdullah",
    phone: "0330-6970819",
    ntn: "F8910191",
    cnic: "3820150225923",
    strn: "04042815-001-19",
    posId: "700000",
    province: "Punjab",
    address: "Near Markaz Tableeghi Jamat Mianwali Road Jauharabad Khushab",
};
