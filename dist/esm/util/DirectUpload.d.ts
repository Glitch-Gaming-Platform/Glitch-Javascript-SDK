import { AxiosProgressEvent, AxiosPromise } from "axios";
/**
 * Direct (browser/CLI) uploads that skip the Glitch API: the API signs a URL and the client
 * PUTs the bytes straight to object storage. The storage behind the URL is either AWS S3 or
 * Azure Blob, chosen by the API per upload.
 *
 * The API only hands out Azure URLs to clients that declare they can handle them, by sending
 * these capabilities (body `capabilities` or header `X-Glitch-Upload-Capabilities`):
 *   - `upload_headers`: the client PUTs with exactly the `upload_headers` from the response
 *     (Azure needs `x-ms-blob-type: BlockBlob`; S3 public uploads need `x-amz-acl`).
 *   - `azure_block`: the client supports Azure block (multipart) uploads, see below.
 */
export declare const DIRECT_UPLOAD_CAPABILITIES: string[];
export declare const DIRECT_UPLOAD_CAPABILITIES_HEADER = "X-Glitch-Upload-Capabilities";
/** S3 allows 10,000 parts per multipart upload; Azure allows 50,000 blocks per blob. */
export declare const S3_MAX_PARTS = 10000;
export declare const AZURE_MAX_PARTS = 50000;
export type DirectUploadProvider = 's3' | 'azure' | 'local';
/** Response of a single-PUT presign (media, deployment, distribution artifact). */
export interface DirectUploadTarget {
    upload_url: string;
    file_path?: string;
    /** Missing on API versions before the Azure migration (always S3 then). */
    provider?: DirectUploadProvider;
    upload_method?: 'PUT' | string;
    /** Send exactly these headers with the PUT. Missing on older API versions. */
    upload_headers?: Record<string, string>;
    expires_in_seconds?: number;
}
/** Response of `titles/{id}/deployments/multipart/initiate`. */
export interface MultipartUploadInit {
    provider?: DirectUploadProvider;
    upload_id?: string;
    file_path: string;
    /** Azure only: the largest chunk the storage accepts. */
    max_part_size_bytes?: number;
    /** Azure only: 50,000. */
    max_parts?: number;
    /** Azure: false (complete with part numbers only). S3: ETags are required. */
    requires_etag?: boolean;
    /** Local/testing disks: upload the whole file with one PUT to this URL. */
    is_local?: boolean;
    upload_url?: string;
}
/** Adds the capabilities to a request body (keeps any the caller already set). */
export declare function withUploadCapabilities<T extends object>(data?: T): T & {
    capabilities: string[];
};
/**
 * Headers for the PUT to a presigned URL. Uses the API's `upload_headers` when present;
 * otherwise (older API) only the given Content-Type, which is what S3 URLs were signed with.
 */
export declare function directUploadHeaders(target: Partial<DirectUploadTarget> | null | undefined, fallbackContentType?: string): Record<string, string>;
export declare function isAzureMultipart(init: Partial<MultipartUploadInit> | null | undefined): boolean;
/**
 * Chunk size and part count for a multipart upload, kept inside the provider's limits.
 * The preferred size shrinks to `max_part_size_bytes` (Azure) and grows when the file would
 * otherwise need more parts than the provider allows.
 */
export declare function planMultipartUpload(fileSize: number, preferredChunkSize: number, init?: Partial<MultipartUploadInit> | null): {
    chunkSize: number;
    totalParts: number;
    maxParts: number;
};
/**
 * Part list for `multipart/complete`. Azure takes part numbers only; S3 needs the ETag of
 * every part.
 */
export declare function multipartCompleteParts(parts: Array<{
    PartNumber: number;
    ETag?: string | null;
}>, init?: Partial<MultipartUploadInit> | null): Array<{
    PartNumber: number;
    ETag?: string;
}>;
/**
 * PUT a file to a presigned URL with the headers the API asked for. No Glitch auth header is
 * sent (storage rejects it).
 */
export declare function putToDirectUploadUrl(target: DirectUploadTarget, body: Blob | ArrayBuffer | Uint8Array | any, fallbackContentType?: string, onUploadProgress?: (progressEvent: AxiosProgressEvent) => void): AxiosPromise<void>;
declare const DirectUpload: {
    DIRECT_UPLOAD_CAPABILITIES: string[];
    DIRECT_UPLOAD_CAPABILITIES_HEADER: string;
    S3_MAX_PARTS: number;
    AZURE_MAX_PARTS: number;
    withUploadCapabilities: typeof withUploadCapabilities;
    directUploadHeaders: typeof directUploadHeaders;
    isAzureMultipart: typeof isAzureMultipart;
    planMultipartUpload: typeof planMultipartUpload;
    multipartCompleteParts: typeof multipartCompleteParts;
    putToDirectUploadUrl: typeof putToDirectUploadUrl;
};
export default DirectUpload;
