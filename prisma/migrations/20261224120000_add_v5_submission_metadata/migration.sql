-- AlterTable
ALTER TABLE "sell_with_us_submissions" ADD COLUMN     "client_reference" TEXT,
ADD COLUMN     "image_url" TEXT,
ADD COLUMN     "model_unsure" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "newsletter_opt_in" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "proof_of_purchase" TEXT,
ADD COLUMN     "receipt_url" TEXT;
