// global imports
import { Route, Routes } from "react-router-dom";

// local imports
import { EmailEditor } from "./EmailEditor";
import { EmailsHome } from "./EmailsHome";
import { GiftCardEmail } from "./GiftCardEmail";

/** The Emails section: the list of emails, and the editor for one. */
export function Emails() {
    return (
        <Routes>
            <Route index element={<EmailsHome />} />
            <Route path="new" element={<EmailEditor />} />
            <Route path="gift-card" element={<GiftCardEmail />} />
            <Route path="edit/:key" element={<EmailEditor />} />
        </Routes>
    );
}
