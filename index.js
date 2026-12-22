(function (exports) {
  "use strict";

  const { findByStoreName } = vendetta.metro;
  const { after } = vendetta.patcher;
  const { showToast } = vendetta.ui.toasts;
  const React = vendetta.metro.common.React;
  const { ScrollView } = vendetta.metro.common.ReactNative;
  const { useProxy } = vendetta.storage;
  const { FormSection, FormInput, FormRow, FormSwitch, FormDivider } =
    vendetta.ui.components.Forms;
  const storage = vendetta.plugin.storage;

  const UserStore = findByStoreName("UserStore");
  const UserProfileStore = findByStoreName("UserProfileStore");

  // أكواد الأيقونات من الذاكرة، ممكن بعضها يحتاج تعديل
  const PRESETS = [
    { id: "staff", name: "Discord Staff", icon: "5e74e9b61934fc1f67c65515d1f7e60d" },
    { id: "partner", name: "Partnered Server Owner", icon: "3f9748e53446a137a052f3454e2de41e" },
    { id: "events", name: "HypeSquad Events", icon: "bf01d1073931f921909045f3a39fd264" },
    { id: "bug1", name: "Bug Hunter", icon: "2717692c7dca7289b35297368a940dd0" },
    { id: "early", name: "Early Supporter", icon: "7060786766c9c840eb3019e725d2b358" },
    { id: "botdev", name: "Early Verified Bot Developer", icon: "6df5892e0f35b051f8b61eace34f4967" },
    { id: "mod", name: "Moderator Programs Alumni", icon: "fee1624003e2fee35cb398e125dc479b" },
    { id: "dev", name: "Active Developer", icon: "6bdc42827a38498929a4920da12695d9" },
    { id: "nitro", name: "Nitro Subscriber", icon: "2ba85e8026a8614b640c2837bcdfe21b" },
    { id: "boost", name: "Server Booster", icon: "51040c70d4f20a921ad6674ff86fc95c" },
  ];

  if (!storage.enabled) storage.enabled = {};
  if (!storage.custom) storage.custom = [];
  if (storage.username === undefined) storage.username = "";
  if (storage.globalName === undefined) storage.globalName = "";

  let unpatches = [];

  const activeBadges = () => {
    const list = [];
    for (const p of PRESETS) {
      if (storage.enabled[p.id]) {
        list.push({ id: "larp_" + p.id, description: p.name, icon: p.icon });
      }
    }
    storage.custom.forEach((c, i) => {
      if (c.on !== false) {
        list.push({ id: "larp_c" + i, description: c.name, icon: c.icon });
      }
    });
    return list;
  };

  function Settings() {
    useProxy(storage);
    const [name, setName] = React.useState("");
    const [icon, setIcon] = React.useState("");
    const h = React.createElement;

    return h(
      ScrollView,
      null,
      h(
        FormSection,
        { title: "الاسم (محلي عندك بس)" },
        h(FormInput, {
          title: "اليوزر (username)",
          placeholder: "اتركه فاضي = بدون تغيير",
          value: storage.username,
          onChange: (v) => (storage.username = v),
        }),
        h(FormInput, {
          title: "الاسم المعروض (display name)",
          placeholder: "اتركه فاضي = بدون تغيير",
          value: storage.globalName,
          onChange: (v) => (storage.globalName = v),
        })
      ),
      h(
        FormSection,
        { title: "الشارات الجاهزة" },
        PRESETS.map((p, i) =>
          h(
            React.Fragment,
            { key: p.id },
            h(FormRow, {
              label: p.name,
              trailing: h(FormSwitch, {
                value: !!storage.enabled[p.id],
                onValueChange: (v) => (storage.enabled[p.id] = v),
              }),
            }),
            i < PRESETS.length - 1 ? h(FormDivider) : null
          )
        )
      ),
      h(
        FormSection,
        { title: "شارة مخصصة" },
        h(FormInput, {
          title: "اسم الشارة",
          value: name,
          onChange: setName,
        }),
        h(FormInput, {
          title: "كود الأيقونة (icon hash)",
          value: icon,
          onChange: setIcon,
        }),
        h(FormRow, {
          label: "➕ إضافة الشارة",
          onPress: () => {
            if (!name.trim() || !icon.trim()) {
              return showToast("اكتب الاسم والكود");
            }
            storage.custom.push({ name: name.trim(), icon: icon.trim(), on: true });
            setName("");
            setIcon("");
            showToast("انضافت الشارة");
          },
        })
      ),
      storage.custom.length
        ? h(
            FormSection,
            { title: "شاراتك المخصصة" },
            storage.custom.map((c, i) =>
              h(FormRow, {
                key: "c" + i,
                label: c.name,
                subLabel: "اضغط للحذف",
                onPress: () => {
                  storage.custom.splice(i, 1);
                  showToast("انحذفت");
                },
              })
            )
          )
        : null,
      h(FormRow, {
        label: "بعد أي تغيير: اقفل البروفايل وافتحه من جديد",
      })
    );
  }

  const plugin = {
    onLoad() {
      let origGetCurrentUser = null;
      try {
        origGetCurrentUser = UserStore.getCurrentUser.bind(UserStore);
      } catch (e) {}

      // ---- الشارات ----
      try {
        unpatches.push(
          after("getUserProfile", UserProfileStore, (args, ret) => {
            try {
              const me = origGetCurrentUser && origGetCurrentUser();
              if (!ret || !me || String(args[0]) !== String(me.id)) return ret;
              const base = (ret.badges || []).filter(
                (b) => !String(b.id).startsWith("larp_")
              );
              ret.badges = [...base, ...activeBadges()];
            } catch (e) {}
            return ret;
          })
        );
      } catch (e) {
        showToast("تعذر تفعيل الشارات");
      }

      // ---- الاسم ----
      const applyName = () => {
        try {
          const me = origGetCurrentUser && origGetCurrentUser();
          if (!me) return;
          if (!me.__larpOrig) {
            Object.defineProperty(me, "__larpOrig", {
              value: { username: me.username, globalName: me.globalName },
              enumerable: false,
              configurable: true,
            });
          }
          me.username = storage.username || me.__larpOrig.username;
          me.globalName = storage.globalName || me.__larpOrig.globalName;
        } catch (e) {}
      };
      applyName();
      const nameTimer = setInterval(applyName, 3000);
      unpatches.push(() => {
        clearInterval(nameTimer);
        try {
          const me = origGetCurrentUser && origGetCurrentUser();
          if (me && me.__larpOrig) {
            me.username = me.__larpOrig.username;
            me.globalName = me.__larpOrig.globalName;
          }
        } catch (e) {}
      });

      // ---- صف في الإعدادات (تجريبي) ----
      try {
        const reg = vendetta.ui?.settings?.registerSection;
        if (typeof reg !== "function") {
          showToast("الصف غير متاح، افتح Plugins ← Larp");
        } else {
          let iconId;
          try {
            iconId = vendetta.ui.assets.getAssetIDByName("ic_badge");
          } catch (e) {}
          const unreg = reg({
            name: "Larp",
            items: [
              {
                key: "LARP_SETTINGS",
                title: "Larp",
                icon: iconId,
                render: async () => ({ default: Settings }),
              },
            ],
          });
          if (typeof unreg === "function") unpatches.push(unreg);
        }
      } catch (e) {
        showToast("الصف غير متاح، افتح Plugins ← Larp");
      }
    },

    onUnload() {
      unpatches.forEach((u) => {
        try {
          u && u();
        } catch (e) {}
      });
      unpatches = [];
    },

    settings: Settings,
  };

  exports.default = plugin;
  Object.defineProperty(exports, "__esModule", { value: true });
  return exports;
})({});
