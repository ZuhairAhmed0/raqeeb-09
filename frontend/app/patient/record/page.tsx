import { uploadDocument } from "../actions";
import Header from "../components/Header";
import RecordView from "../components/RecordView";
import UploadDocument from "../components/UploadDocument";

export default function Record() {
  return (
    <>
      <Header
        title="سجلي الطبي"
        action={<UploadDocument action={uploadDocument} keys={["patient/records/"]} />}
      />
      <RecordView />
    </>
  );
}
