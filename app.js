
// ====================================
// STATUS GAINS
// POWERED BY CYBERDOGG TECH
// ====================================

// SUPABASE CONNECTION
const SUPABASE_URL = "https://tzgasonklyvskehrpckx.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Ptt5ZaFOIw1F7TIBUSBhVg_nISDwdvx";

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

let mode = "login";
let currentUser = null;
let profile = null;
let recoveryMode = false;

const $ = id => document.getElementById(id);

const show = (id, yes = true) => {
  $(id).classList.toggle("hidden", !yes);
};

function msg(id, text) {
  $(id).textContent = text;
}

function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

// ====================================
// LOGIN / SIGNUP MODE
// ====================================

function setMode(next) {
  mode = next;

  $("loginTab").classList.toggle("active", mode === "login");
  $("signupTab").classList.toggle("active", mode === "signup");

  show("usernameWrap", mode === "signup");
  show("refWrap", mode === "signup");

  $("authSubmit").textContent =
    mode === "login" ? "Login" : "Create account";

  msg("authMsg", "");
}

$("loginTab").onclick = () => setMode("login");
$("signupTab").onclick = () => setMode("signup");

// ====================================
// REGISTER / LOGIN
// ====================================

$("authForm").onsubmit = async e => {
  e.preventDefault();

  msg("authMsg", "Please wait...");

  const email = $("email").value.trim();
  const password = $("password").value;
  const username = $("username").value.trim();

  try {

    if (mode === "signup") {

      if (username.length < 3) {
        throw Error("Username must be at least 3 characters.");
      }

      const { data, error } = await db.auth.signUp({
        email,
        password,
        options: {
          data: { username },
          emailRedirectTo: window.location.origin
        }
      });

      if (error) throw error;

      if (data.session) {
        await boot();
      } else {
        msg(
          "authMsg",
          "Account created! Check your email and confirm your account."
        );
      }

    } else {

      const { error } = await db.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      await boot();
    }

  } catch (err) {
    msg("authMsg", err.message || "Something went wrong.");
  }
};

// ====================================
// FORGOT PASSWORD
// ====================================

$("forgotBtn").onclick = async () => {

  const email = $("email").value.trim();

  if (!email) {
    msg("authMsg", "Enter your registered email first.");
    return;
  }

  msg("authMsg", "Sending password recovery email...");

  try {

    const { error } = await db.auth.resetPasswordForEmail(
      email,
      {
        redirectTo: window.location.origin
      }
    );

    if (error) throw error;

    msg(
      "authMsg",
      "If an account exists for this email, a recovery email has been sent. Check your inbox."
    );

  } catch (err) {
    msg("authMsg", err.message);
  }
};

// ====================================
// DETECT PASSWORD RECOVERY LINK
// ====================================

db.auth.onAuthStateChange((event, session) => {

  if (event === "PASSWORD_RECOVERY") {

    recoveryMode = true;

    show("auth", false);
    show("app", false);
    show("resetBox", true);
    show("logout", false);

    msg("resetMsg", "Enter your new password below.");
  }

});

// ====================================
// UPDATE PASSWORD
// ====================================

$("resetForm").onsubmit = async e => {

  e.preventDefault();

  const password = $("newPassword").value;
  const confirm = $("confirmPassword").value;

  if (password.length < 6) {
    msg("resetMsg", "Password must have at least 6 characters.");
    return;
  }

  if (password !== confirm) {
    msg("resetMsg", "Passwords do not match.");
    return;
  }

  msg("resetMsg", "Updating password...");

  try {

    const { error } = await db.auth.updateUser({
      password
    });

    if (error) throw error;

    msg("resetMsg", "Password successfully updated! Please log in.");

    await db.auth.signOut();

    recoveryMode = false;

    $("resetForm").reset();

    setTimeout(() => {
      show("resetBox", false);
      show("auth", true);
      setMode("login");
      msg("authMsg", "Your password has been changed. Log in with your new password.");
    }, 1200);

  } catch (err) {
    msg("resetMsg", err.message);
  }
};

// ====================================
// LOGOUT
// ====================================

$("logout").onclick = async () => {
  await db.auth.signOut();
  location.reload();
};

// ====================================
// LOAD USER DASHBOARD
// ====================================

async function boot() {

  const {
    data: { user },
    error: authError
  } = await db.auth.getUser();

  if (authError) throw authError;

  if (!user) return;

  currentUser = user;

  const { data: p, error } = await db
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (error) throw error;

  profile = p;

  show("auth", false);
  show("resetBox", false);
  show("app", true);
  show("logout", true);

  $("helloName").textContent = p.username;
  $("coins").textContent = p.coins;
  $("myCode").textContent = p.referral_code;

  const { count, error: countError } = await db
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("referred_by", user.id);

  if (countError) throw countError;

  $("refCount").textContent = count || 0;

  if (p.is_admin) {
    show("admin", true);
    await loadAdmin();
  }

  await loadPosts();
}

// ====================================
// REFERRAL CODE
// ====================================

$("copyCode").onclick = async () => {

  try {
    await navigator.clipboard.writeText(profile.referral_code);
    $("copyCode").textContent = "Copied!";

    setTimeout(() => {
      $("copyCode").textContent = "Copy";
    }, 1500);

  } catch {
    alert("Unable to copy. Please copy your referral code manually.");
  }
};

// ====================================
// PUBLISH STATUS
// ====================================

$("postForm").onsubmit = async e => {

  e.preventDefault();

  msg("postMsg", "Publishing...");

  const body = $("postBody").value.trim();

  if (!body) return;

  const { error } = await db
    .from("posts")
    .insert({
      user_id: currentUser.id,
      body
    });

  if (error) {
    msg("postMsg", error.message);
  } else {

    $("postBody").value = "";

    msg("postMsg", "Status published successfully!");

    await loadPosts();
  }
};

// ====================================
// COMMUNITY FEED
// ====================================

$("refresh").onclick = loadPosts;

async function loadPosts() {

  const { data, error } = await db
    .from("posts")
    .select(`
      id,
      user_id,
      body,
      created_at,
      profiles(username),
      likes(user_id)
    `)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    $("posts").textContent = error.message;
    return;
  }

  $("posts").innerHTML = data.length
    ? data.map(p => {

      const liked = p.likes.some(
        l => l.user_id === currentUser.id
      );

      const count = p.likes.length;

      return `
        <article class="post">

          <div class="postTop">
            <span class="postName">
              ${escapeHTML(p.profiles?.username || "Member")}
            </span>

            <span class="postDate">
              ${new Date(p.created_at).toLocaleString()}
            </span>
          </div>

          <div class="postBody">
            ${escapeHTML(p.body)}
          </div>

          <button
            class="like"
            data-id="${p.id}"
            ${liked || p.user_id === currentUser.id ? "disabled" : ""}
          >
            ♥ ${count} · ${
              liked ? "Liked" :
              p.user_id === currentUser.id ? "Your status" :
              "Like (+5 coins)"
            }
          </button>

        </article>
      `;

    }).join("")

    : "<article class='post muted'>No statuses yet. Be the first to share one.</article>";

  document.querySelectorAll(".like:not(:disabled)")
    .forEach(button => {

      button.onclick = async () => {

        button.disabled = true;

        const { error } = await db
          .from("likes")
          .insert({
            post_id: button.dataset.id,
            user_id: currentUser.id
          });

        if (error) {
          alert(error.message);
          button.disabled = false;
        } else {
          await refreshProfile();
          await loadPosts();
        }

      };

    });
}

// ====================================
// REFRESH COINS
// ====================================

async function refreshProfile() {

  const { data, error } = await db
    .from("profiles")
    .select("coins")
    .eq("id", currentUser.id)
    .single();

  if (!error && data) {
    $("coins").textContent = data.coins;
  }
}

// ====================================
// ADMIN DASHBOARD
// ====================================

async function loadAdmin() {

  const { data, error } = await db
    .from("profiles")
    .select("username,created_at,coins")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    $("adminData").textContent = error.message;
    return;
  }

  $("adminData").innerHTML = data.map(u => `
    <div class="adminRow">

      <b>${escapeHTML(u.username)}</b>

      · ${u.coins} coins

      <span class="small">
        · ${new Date(u.created_at).toLocaleDateString()}
      </span>

    </div>
  `).join("");
}

// ====================================
// START APPLICATION
// ====================================

(async () => {

  if (
    SUPABASE_URL.startsWith("YOUR_") ||
    SUPABASE_ANON_KEY.startsWith("YOUR_")
  ) {
    msg("authMsg", "Please configure your Supabase credentials in app.js.");
    return;
  }

  try {

    const {
      data: { session }
    } = await db.auth.getSession();

    if (session && !recoveryMode) {
      await boot();
    }

  } catch (err) {
    msg("authMsg", err.message);
  }

})();
