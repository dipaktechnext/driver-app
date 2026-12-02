import axios from "axios";
const apiClient = axios.create({
  baseURL: "https://cdp.xka.mybluehost.me/cabbooking-backend/api/",
  timeout: 50000,
});

export default apiClient;
